<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import {
		Maximize2,
		Minimize2,
		RotateCw,
		RefreshCw,
		Box,
		AlertCircle,
		Upload
	} from '@lucide/svelte';
	import type * as THREEType from 'three';
	import type { OrbitControls as OrbitControlsType } from 'three/examples/jsm/controls/OrbitControls.js';
	import type { Model3DAsset } from '$lib/types/fashion';
	import { appStore } from '$lib/stores/app.svelte';
	import { getCopy } from '$lib/i18n/translations';
	import { disposeThreeObjectTree } from '$lib/services/glbUtils';
	import { validateAndPersistModelAsset } from '$lib/services/storage';

	type CameraPreset = 'front' | 'side' | 'back' | 'detail' | 'reset';

	let {
		modelUrl = null,
		modelName = '',
		compact = false,
		onSelectSampleGlb,
		onUploadLocalGlb
	}: {
		modelUrl?: string | null;
		modelName?: string;
		compact?: boolean;
		onSelectSampleGlb?: () => void;
		onUploadLocalGlb?: (asset: Model3DAsset) => void;
	} = $props();

	let copy = $derived(getCopy(appStore.locale));

	let containerEl = $state<HTMLDivElement | null>(null);
	let canvasHostEl = $state<HTMLDivElement | null>(null);
	let fileInputEl = $state<HTMLInputElement | null>(null);

	let loading = $state(false);
	let loadProgress = $state(0);
	let errorMessage = $state<string | null>(null);
	let isFullscreen = $state(false);
	let autoRotate = $state(false);
	let activePreset = $state<CameraPreset>('front');
	let webglContextLost = $state(false);

	// Three.js mutable references kept outside reactive proxies
	let threeModule: typeof THREEType | null = null;
	let renderer: THREEType.WebGLRenderer | null = null;
	let scene: THREEType.Scene | null = null;
	let camera: THREEType.PerspectiveCamera | null = null;
	let controls: OrbitControlsType | null = null;
	let currentModelRoot: THREEType.Object3D | null = null;
	let envTexture: THREEType.Texture | null = null;
	let resizeObserver: ResizeObserver | null = null;

	let frameId = 0;
	let renderBusy = false;
	let renderDirty = false;
	let isSoftwareGl = false;
	let disposed = false;

	// Smooth camera transition target
	let camTransitionActive = false;
	let targetCamPos: THREEType.Vector3 | null = null;
	let targetLookAt: THREEType.Vector3 | null = null;
	let lastClockTime = 0;
	let loadedUrlCache = '';

	function detectSoftwareWebGL(): boolean {
		try {
			const probe = document.createElement('canvas');
			const gl = probe.getContext('webgl2') || probe.getContext('webgl');
			if (!gl) return true;
			const ext = gl.getExtension('WEBGL_debug_renderer_info');
			const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
			const gpu = String(gl.getParameter(param));
			gl.getExtension('WEBGL_lose_context')?.loseContext();
			return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
		} catch {
			return false;
		}
	}

	function disposeObjectTree(obj: THREEType.Object3D) {
		disposeThreeObjectTree(obj);
	}

	function cancelScheduledFrame() {
		if (frameId) {
			cancelAnimationFrame(frameId);
			clearTimeout(frameId);
			frameId = 0;
		}
	}

	function afterDraw(cb: () => void) {
		if (!renderer || disposed) return;
		try {
			const gl = renderer.getContext() as WebGL2RenderingContext;
			if (gl.fenceSync) {
				const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
				gl.flush();
				const poll = () => {
					if (disposed) return;
					const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
					if (state === gl.UNSIGNALED) {
						frameId = window.setTimeout(poll, 5);
					} else {
						if (sync) gl.deleteSync(sync);
						frameId = window.setTimeout(cb, 80);
					}
				};
				frameId = window.setTimeout(poll, 5);
				return;
			}
		} catch {
			// Fallback timer if fenceSync unavailable
		}
		frameId = window.setTimeout(cb, 80);
	}

	function requestRender() {
		if (disposed || !renderer || !scene || !camera || !controls || webglContextLost) return;
		if (document.hidden) return;
		if (renderBusy) {
			renderDirty = true;
			return;
		}
		renderBusy = true;

		frameId = requestAnimationFrame((now) => {
			if (disposed || !renderer || !scene || !camera || !controls || !threeModule) {
				renderBusy = false;
				return;
			}
			renderDirty = false;
			const dt = lastClockTime ? Math.min((now - lastClockTime) / 1000, 0.1) : 0.016;
			lastClockTime = now;

			let needsAnotherFrame = false;

			if (camTransitionActive && targetCamPos && targetLookAt) {
				const lambda = 7.5;
				camera.position.x = threeModule.MathUtils.damp(
					camera.position.x,
					targetCamPos.x,
					lambda,
					dt
				);
				camera.position.y = threeModule.MathUtils.damp(
					camera.position.y,
					targetCamPos.y,
					lambda,
					dt
				);
				camera.position.z = threeModule.MathUtils.damp(
					camera.position.z,
					targetCamPos.z,
					lambda,
					dt
				);
				controls.target.x = threeModule.MathUtils.damp(
					controls.target.x,
					targetLookAt.x,
					lambda,
					dt
				);
				controls.target.y = threeModule.MathUtils.damp(
					controls.target.y,
					targetLookAt.y,
					lambda,
					dt
				);
				controls.target.z = threeModule.MathUtils.damp(
					controls.target.z,
					targetLookAt.z,
					lambda,
					dt
				);

				if (camera.position.distanceTo(targetCamPos) < 0.015) {
					camera.position.copy(targetCamPos);
					controls.target.copy(targetLookAt);
					camTransitionActive = false;
				} else {
					needsAnotherFrame = true;
				}
			}

			const controlsChanged = controls.update();
			if (autoRotate || (controls.enableDamping && controlsChanged)) {
				needsAnotherFrame = true;
			}

			renderer.render(scene, camera);

			const done = () => {
				renderBusy = false;
				if ((renderDirty || needsAnotherFrame) && !disposed && !document.hidden) {
					requestRender();
				}
			};

			if (isSoftwareGl) {
				afterDraw(done);
			} else {
				done();
			}
		});
	}

	async function ensureThreeEngine(): Promise<boolean> {
		if (renderer && scene && camera && controls && threeModule) return true;
		if (!canvasHostEl) return false;

		const [THREE, { OrbitControls }, { RoomEnvironment }] = await Promise.all([
			import('three'),
			import('three/examples/jsm/controls/OrbitControls.js'),
			import('three/examples/jsm/environments/RoomEnvironment.js')
		]);

		if (disposed || !canvasHostEl) return false;

		threeModule = THREE;
		isSoftwareGl = detectSoftwareWebGL();

		const width = Math.max(canvasHostEl.clientWidth, 320);
		const height = Math.max(canvasHostEl.clientHeight, 360);

		renderer = new THREE.WebGLRenderer({
			antialias: !isSoftwareGl,
			powerPreference: 'high-performance',
			alpha: false
		});
		renderer.outputColorSpace = THREE.SRGBColorSpace;
		renderer.toneMapping = THREE.ACESFilmicToneMapping;
		renderer.toneMappingExposure = 1.12;
		renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
		renderer.setSize(width, height);
		renderer.shadowMap.enabled = !isSoftwareGl;
		renderer.shadowMap.type = THREE.PCFSoftShadowMap;
		renderer.domElement.style.display = 'block';
		renderer.domElement.style.width = '100%';
		renderer.domElement.style.height = '100%';
		renderer.domElement.style.touchAction = 'none';

		renderer.domElement.addEventListener('webglcontextlost', (e) => {
			e.preventDefault();
			webglContextLost = true;
			cancelScheduledFrame();
		});
		renderer.domElement.addEventListener('webglcontextrestored', () => {
			webglContextLost = false;
			requestRender();
		});

		canvasHostEl.innerHTML = '';
		canvasHostEl.appendChild(renderer.domElement);

		scene = new THREE.Scene();
		scene.background = new THREE.Color(0x070811);
		scene.fog = new THREE.FogExp2(0x070811, 0.08);

		const pmrem = new THREE.PMREMGenerator(renderer);
		envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
		scene.environment = envTexture;
		pmrem.dispose();

		// 3-Point Studio Lighting + Subtle Ground Plinth
		const hemi = new THREE.HemisphereLight(0xc4b5fd, 0x111322, 0.7);
		scene.add(hemi);

		const keyLight = new THREE.DirectionalLight(0xfff5ea, 2.1);
		keyLight.position.set(2.8, 4.2, 3.2);
		keyLight.castShadow = !isSoftwareGl;
		keyLight.shadow.mapSize.set(1024, 1024);
		keyLight.shadow.camera.near = 0.5;
		keyLight.shadow.camera.far = 14;
		keyLight.shadow.camera.left = -2.2;
		keyLight.shadow.camera.right = 2.2;
		keyLight.shadow.camera.top = 2.5;
		keyLight.shadow.camera.bottom = -2.5;
		keyLight.shadow.bias = -0.0005;
		keyLight.shadow.normalBias = 0.02;
		scene.add(keyLight);

		const fillLight = new THREE.DirectionalLight(0xa5b4fc, 0.85);
		fillLight.position.set(-3.2, 2.2, 2.0);
		scene.add(fillLight);

		const rimLight = new THREE.DirectionalLight(0xa855f7, 1.35);
		rimLight.position.set(0, 2.8, -3.5);
		scene.add(rimLight);

		// Architectural Studio Stage Plinth
		const plinthGeo = new THREE.CylinderGeometry(1.15, 1.25, 0.08, 48);
		const plinthMat = new THREE.MeshStandardMaterial({
			color: 0x0f1221,
			roughness: 0.45,
			metalness: 0.25
		});
		const plinth = new THREE.Mesh(plinthGeo, plinthMat);
		plinth.position.y = -0.04;
		plinth.receiveShadow = true;
		scene.add(plinth);

		const ringGeo = new THREE.RingGeometry(1.12, 1.155, 64);
		ringGeo.rotateX(-Math.PI / 2);
		const ringMat = new THREE.MeshBasicMaterial({
			color: 0x7c3aed,
			transparent: true,
			opacity: 0.45
		});
		const ring = new THREE.Mesh(ringGeo, ringMat);
		ring.position.y = 0.002;
		scene.add(ring);

		camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 40);
		camera.position.set(0, 1.25, 3.1);

		controls = new OrbitControls(camera, renderer.domElement);
		controls.enableDamping = !isSoftwareGl;
		controls.dampingFactor = 0.07;
		controls.enablePan = true;
		controls.minDistance = 1.1;
		controls.maxDistance = 6.5;
		controls.maxPolarAngle = Math.PI * 0.54;
		controls.minPolarAngle = 0.25;
		controls.target.set(0, 0.9, 0);
		controls.autoRotate = autoRotate && !isSoftwareGl;
		controls.autoRotateSpeed = 1.8;

		controls.addEventListener('start', () => {
			camTransitionActive = false;
			requestRender();
		});
		controls.addEventListener('change', () => {
			requestRender();
		});

		resizeObserver = new ResizeObserver(() => {
			if (!canvasHostEl || !renderer || !camera) return;
			const w = Math.max(canvasHostEl.clientWidth, 280);
			const h = Math.max(canvasHostEl.clientHeight, 320);
			camera.aspect = w / h;
			camera.updateProjectionMatrix();
			renderer.setSize(w, h);
			requestRender();
		});
		resizeObserver.observe(canvasHostEl);

		document.addEventListener('visibilitychange', handleVisibility);
		return true;
	}

	function handleVisibility() {
		if (document.hidden) {
			cancelScheduledFrame();
		} else if (modelUrl) {
			requestRender();
		}
	}

	async function loadModelFromUrl(url: string) {
		loading = true;
		loadProgress = 12;
		errorMessage = null;

		try {
			const ready = await ensureThreeEngine();
			if (!ready || !scene || !threeModule) return;

			const [{ GLTFLoader }, { DRACOLoader }] = await Promise.all([
				import('three/examples/jsm/loaders/GLTFLoader.js'),
				import('three/examples/jsm/loaders/DRACOLoader.js')
			]);

			const dracoLoader = new DRACOLoader();
			dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');

			const loader = new GLTFLoader();
			loader.setDRACOLoader(dracoLoader);

			const gltf = await new Promise<{ scene: THREEType.Group }>((resolve, reject) => {
				loader.load(
					url,
					(res) => resolve(res),
					(evt) => {
						if (evt.total > 0) {
							loadProgress = Math.min(95, Math.round((evt.loaded / evt.total) * 100));
						}
					},
					(err) => reject(err)
				);
			});

			dracoLoader.dispose();
			if (disposed || !scene || !threeModule) return;

			if (currentModelRoot) {
				scene.remove(currentModelRoot);
				disposeObjectTree(currentModelRoot);
				currentModelRoot = null;
			}

			const root = gltf.scene;
			root.traverse((child) => {
				const mesh = child as THREEType.Mesh;
				if (mesh.isMesh) {
					mesh.castShadow = !isSoftwareGl;
					mesh.receiveShadow = true;
				}
			});

			// Normalize model scale & place bottom-center flush on plinth (y = 0.02)
			const box = new threeModule.Box3().setFromObject(root);
			const size = box.getSize(new threeModule.Vector3());
			const maxDim = Math.max(size.x, size.y, size.z) || 1;
			const normScale = 1.65 / maxDim;
			root.scale.setScalar(normScale);

			const scaledBox = new threeModule.Box3().setFromObject(root);
			const center = scaledBox.getCenter(new threeModule.Vector3());
			root.position.x -= center.x;
			root.position.z -= center.z;
			root.position.y -= scaledBox.min.y - 0.02;

			scene.add(root);
			currentModelRoot = root;
			loadedUrlCache = url;
			loadProgress = 100;
			loading = false;

			applyCameraPreset('front', true);
		} catch (err) {
			loading = false;
			errorMessage =
				err instanceof Error
					? err.message
					: appStore.locale === 'ar'
						? 'تعذر تحميل ملف المجسم ثلاثي الأبعاد.'
						: 'Failed to load 3D GLB/glTF asset.';
		}
	}

	function applyCameraPreset(preset: CameraPreset, immediate = false) {
		if (!threeModule || !camera || !controls) return;
		activePreset = preset;

		const positions: Record<CameraPreset, [number, number, number]> = {
			front: [0, 1.15, 2.85],
			side: [2.65, 1.15, 0.2],
			back: [0, 1.15, -2.85],
			detail: [0.65, 1.28, 1.35],
			reset: [0, 1.15, 2.85]
		};
		const lookTargets: Record<CameraPreset, [number, number, number]> = {
			front: [0, 0.88, 0],
			side: [0, 0.88, 0],
			back: [0, 0.88, 0],
			detail: [0, 1.02, 0],
			reset: [0, 0.88, 0]
		};

		const [px, py, pz] = positions[preset];
		const [tx, ty, tz] = lookTargets[preset];

		if (immediate) {
			camera.position.set(px, py, pz);
			controls.target.set(tx, ty, tz);
			camTransitionActive = false;
			controls.update();
			requestRender();
			return;
		}

		targetCamPos = new threeModule.Vector3(px, py, pz);
		targetLookAt = new threeModule.Vector3(tx, ty, tz);
		camTransitionActive = true;
		lastClockTime = performance.now();
		requestRender();
	}

	function toggleAutoRotate() {
		autoRotate = !autoRotate;
		if (controls) {
			controls.autoRotate = autoRotate && !isSoftwareGl;
		}
		if (autoRotate) {
			requestRender();
		}
	}

	async function toggleFullscreen() {
		if (!containerEl) return;
		try {
			if (!document.fullscreenElement) {
				await containerEl.requestFullscreen();
				isFullscreen = true;
			} else {
				await document.exitFullscreen();
				isFullscreen = false;
			}
		} catch {
			// Fullscreen not allowed in certain iframe sandboxes
		}
	}

	async function handleLocalFileChange(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;
		loading = true;
		const res = await validateAndPersistModelAsset(file, appStore.activeTenantId);
		if (!res.ok) {
			loading = false;
			appStore.pushToast({
				type: 'error',
				title: appStore.locale === 'ar' ? res.errorAr : res.errorEn
			});
			input.value = '';
			return;
		}
		onUploadLocalGlb?.(res.asset);
		input.value = '';
	}

	$effect(() => {
		const url = modelUrl;
		untrack(() => {
			if (!url) {
				loadedUrlCache = '';
				cancelScheduledFrame();
				return;
			}
			if (url !== loadedUrlCache) {
				loadModelFromUrl(url);
			}
		});
	});

	onDestroy(() => {
		disposed = true;
		cancelScheduledFrame();
		document.removeEventListener('visibilitychange', handleVisibility);
		resizeObserver?.disconnect();
		if (scene) {
			if (currentModelRoot) {
				scene.remove(currentModelRoot);
			}
			disposeObjectTree(scene);
			currentModelRoot = null;
		}
		envTexture?.dispose();
		controls?.dispose();
		renderer?.dispose();
		renderer?.forceContextLoss?.();
		if (canvasHostEl) {
			canvasHostEl.innerHTML = '';
		}
	});
</script>

<div
	bind:this={containerEl}
	class="relative flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#070811] {compact
		? 'h-[420px]'
		: 'h-[520px] sm:h-[600px]'}"
>
	<!-- Top Minimal HUD Bar (No backdrop-filter over WebGL canvas) -->
	<div
		class="z-10 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0b0d18] px-4 py-2.5"
	>
		<div class="flex items-center gap-2 min-w-0">
			<Box class="h-4 w-4 shrink-0 text-violet-400" />
			<span class="truncate text-xs font-medium text-white">
				{modelName || copy.viewer.title}
			</span>
		</div>

		<div class="flex items-center gap-2 shrink-0">
			{#if onUploadLocalGlb}
				<input
					bind:this={fileInputEl}
					type="file"
					accept=".glb,.gltf"
					onchange={handleLocalFileChange}
					class="hidden"
				/>
				<button
					type="button"
					onclick={() => fileInputEl?.click()}
					class="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-[#141728] px-2.5 py-1 text-xs font-medium text-[#d8d7e8] hover:border-violet-500/40 hover:text-white whitespace-nowrap"
				>
					<Upload class="h-3.5 w-3.5 text-violet-400" />
					{copy.viewer.uploadLocalGlb}
				</button>
			{/if}

			{#if modelUrl}
				<button
					type="button"
					onclick={toggleFullscreen}
					class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#141728] text-[#d8d7e8] hover:text-white"
					aria-label={isFullscreen ? copy.viewer.exitFullscreen : copy.viewer.fullscreen}
				>
					{#if isFullscreen}
						<Minimize2 class="h-3.5 w-3.5" />
					{:else}
						<Maximize2 class="h-3.5 w-3.5" />
					{/if}
				</button>
			{/if}
		</div>
	</div>

	<!-- Viewport Stage -->
	<div class="relative flex-1 w-full overflow-hidden">
		<div bind:this={canvasHostEl} class="h-full w-full"></div>

		{#if !modelUrl}
			<div
				class="absolute inset-0 flex flex-col items-center justify-center bg-[#080a14] p-6 text-center"
			>
				<div
					class="flex h-14 w-14 items-center justify-center rounded-2xl border border-violet-500/30 bg-violet-600/10 text-violet-400"
				>
					<Box class="h-7 w-7" />
				</div>
				<h3 class="mt-4 text-base font-semibold text-white">{copy.viewer.noModelTitle}</h3>
				<p class="mt-2 max-w-md text-xs leading-relaxed text-[#9b9ab0]">
					{copy.viewer.noModelDesc}
				</p>
				{#if onSelectSampleGlb}
					<button
						type="button"
						onclick={onSelectSampleGlb}
						class="mt-5 min-h-10 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-violet-500 whitespace-nowrap"
					>
						{copy.viewer.loadDemoGlb}
					</button>
				{/if}
			</div>
		{:else if loading}
			<div
				class="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#070811]/90 p-6 text-center"
			>
				<div
					class="h-9 w-9 animate-spin rounded-full border-2 border-violet-500/30 border-t-violet-400"
				></div>
				<p class="mt-3 text-xs font-medium text-white">{copy.viewer.loadingModel}</p>
				<div class="mt-2 h-1.5 w-48 overflow-hidden rounded-full bg-white/10">
					<div
						class="h-full bg-violet-500 transition-all duration-150"
						style="width: {loadProgress}%"
					></div>
				</div>
			</div>
		{:else if errorMessage || webglContextLost}
			<div
				class="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#080a14] p-6 text-center"
			>
				<AlertCircle class="h-8 w-8 text-rose-400" />
				<p class="mt-3 max-w-md text-sm font-medium text-white">
					{errorMessage ?? 'WebGL context interrupted.'}
				</p>
				<button
					type="button"
					onclick={() => modelUrl && loadModelFromUrl(modelUrl)}
					class="mt-4 inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-[#141728] px-3.5 py-1.5 text-xs font-medium text-white hover:border-violet-500"
				>
					<RefreshCw class="h-3.5 w-3.5" />
					Retry
				</button>
			</div>
		{/if}
	</div>

	<!-- Bottom Control Dock (Solid dark surface, zero viewport occlusion) -->
	{#if modelUrl && !errorMessage}
		<div
			class="z-10 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#0b0d18] px-3 py-2.5 sm:px-4"
		>
			<div class="flex flex-wrap items-center gap-1">
				{#each (['front', 'side', 'back', 'detail'] as const) as preset (preset)}
					<button
						type="button"
						onclick={() => applyCameraPreset(preset)}
						class="min-h-8 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap {activePreset ===
						preset
							? 'bg-violet-600 text-white'
							: 'text-[#b4b3c7] hover:bg-white/5 hover:text-white'}"
					>
						{copy.viewer.presets[preset]}
					</button>
				{/each}
			</div>

			<div class="flex items-center gap-1.5">
				<button
					type="button"
					onclick={toggleAutoRotate}
					class="inline-flex min-h-8 items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap {autoRotate
						? 'border-violet-500/60 bg-violet-600/20 text-violet-200'
						: 'border-white/10 text-[#b4b3c7] hover:text-white'}"
				>
					<RotateCw class="h-3.5 w-3.5" />
					{copy.viewer.autoRotate}
				</button>
				<button
					type="button"
					onclick={() => applyCameraPreset('reset')}
					class="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-white/10 px-2.5 py-1 text-xs font-medium text-[#b4b3c7] hover:text-white whitespace-nowrap"
				>
					<RefreshCw class="h-3.5 w-3.5" />
					{copy.viewer.presets.reset}
				</button>
			</div>
		</div>
	{/if}
</div>
