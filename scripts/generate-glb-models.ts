import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

// Minimal FileReader polyfill for Node.js so Three.js GLTFExporter binary mode works cleanly
if (typeof globalThis.FileReader === 'undefined') {
	class NodeFileReader {
		result: ArrayBuffer | string | null = null;
		onloadend: (() => void) | null = null;
		onload: (() => void) | null = null;
		onerror: ((err: unknown) => void) | null = null;

		readAsArrayBuffer(blob: Blob) {
			blob
				.arrayBuffer()
				.then((buf) => {
					this.result = buf;
					this.onload?.();
					this.onloadend?.();
				})
				.catch((err) => {
					this.onerror?.(err);
					this.onloadend?.();
				});
		}

		readAsDataURL(blob: Blob) {
			blob
				.arrayBuffer()
				.then((buf) => {
					const b64 = Buffer.from(buf).toString('base64');
					this.result = `data:${blob.type || 'application/octet-stream'};base64,${b64}`;
					this.onload?.();
					this.onloadend?.();
				})
				.catch((err) => {
					this.onerror?.(err);
					this.onloadend?.();
				});
		}
	}
	(globalThis as unknown as Record<string, unknown>).FileReader = NodeFileReader;
}

function createLatheTorso(
	profile: Array<[number, number]>,
	scaleX = 1.18,
	scaleZ = 0.72,
	segments = 36
): THREE.BufferGeometry {
	const points = profile.map(([r, y]) => new THREE.Vector2(r, y));
	const geo = new THREE.LatheGeometry(points, segments);
	geo.scale(scaleX, 1, scaleZ);
	geo.computeVertexNormals();
	return geo;
}

function createSleeve(
	points: THREE.Vector3[],
	radiusStart: number,
	radiusEnd: number,
	tubularSegments = 20
): THREE.BufferGeometry {
	const curve = new THREE.CatmullRomCurve3(points);
	const geo = new THREE.TubeGeometry(curve, tubularSegments, 1, 18, false);
	const pos = geo.attributes.position;
	const normal = geo.attributes.normal;
	const center = new THREE.Vector3();
	const v = new THREE.Vector3();

	const radialSegments = 18;
	for (let i = 0; i <= tubularSegments; i++) {
		const t = i / tubularSegments;
		curve.getPointAt(t, center);
		const targetR = THREE.MathUtils.lerp(radiusStart, radiusEnd, t);
		for (let j = 0; j <= radialSegments; j++) {
			const idx = i * (radialSegments + 1) + j;
			v.fromBufferAttribute(pos, idx);
			v.sub(center).multiplyScalar(targetR).add(center);
			pos.setXYZ(idx, v.x, v.y, v.z);
		}
	}
	normal.needsUpdate = true;
	pos.needsUpdate = true;
	geo.computeVertexNormals();
	return geo;
}

function buildTrenchCoat(): THREE.Group {
	const group = new THREE.Group();
	group.name = 'ObsidianTrenchCoat';

	const woolMat = new THREE.MeshStandardMaterial({
		name: 'ObsidianWool',
		color: 0x1b1e28,
		roughness: 0.84,
		metalness: 0.04
	});
	const lapelMat = new THREE.MeshStandardMaterial({
		name: 'SatinLapelTrim',
		color: 0x12141c,
		roughness: 0.48,
		metalness: 0.12
	});
	const liningMat = new THREE.MeshStandardMaterial({
		name: 'VioletLining',
		color: 0x3b1d6a,
		roughness: 0.55,
		metalness: 0.08
	});
	const metalMat = new THREE.MeshStandardMaterial({
		name: 'GunmetalHardware',
		color: 0x8b92a8,
		roughness: 0.22,
		metalness: 0.92
	});
	const buttonMat = new THREE.MeshStandardMaterial({
		name: 'MatteHornButton',
		color: 0x0d0e14,
		roughness: 0.3,
		metalness: 0.15
	});

	// 1. Primary tailored coat body (flared hem -> cinched waist -> structured chest -> shoulder)
	const torsoGeo = createLatheTorso(
		[
			[0.34, 0.0],
			[0.33, 0.18],
			[0.29, 0.45],
			[0.24, 0.72],
			[0.27, 0.98],
			[0.28, 1.18],
			[0.21, 1.32],
			[0.11, 1.36]
		],
		1.25,
		0.76
	);
	const torso = new THREE.Mesh(torsoGeo, woolMat);
	torso.name = 'CoatBody';
	group.add(torso);

	// 2. Inner neck lining collar insert
	const innerCollarGeo = createLatheTorso(
		[
			[0.105, 1.24],
			[0.108, 1.37],
			[0.095, 1.39]
		],
		1.12,
		0.84
	);
	const innerCollar = new THREE.Mesh(innerCollarGeo, liningMat);
	innerCollar.name = 'InnerLining';
	group.add(innerCollar);

	// 3. Structured stand collar
	const collarGeo = createLatheTorso(
		[
			[0.12, 1.31],
			[0.135, 1.42],
			[0.125, 1.44]
		],
		1.18,
		0.85
	);
	const collar = new THREE.Mesh(collarGeo, lapelMat);
	collar.name = 'StandCollar';
	group.add(collar);

	// 4. Sculpted peak lapels (left & right)
	const lapelShape = new THREE.Shape();
	lapelShape.moveTo(0, 0);
	lapelShape.lineTo(0.11, 0.34);
	lapelShape.lineTo(0.02, 0.4);
	lapelShape.lineTo(-0.04, 0.08);
	lapelShape.closePath();

	const lapelGeo = new THREE.ExtrudeGeometry(lapelShape, {
		depth: 0.018,
		bevelEnabled: true,
		bevelThickness: 0.006,
		bevelSize: 0.005,
		bevelSegments: 2
	});

	const leftLapel = new THREE.Mesh(lapelGeo, lapelMat);
	leftLapel.position.set(0.04, 0.92, 0.2);
	leftLapel.rotation.set(-0.18, 0.24, -0.14);
	leftLapel.name = 'LeftLapel';
	group.add(leftLapel);

	const rightLapel = new THREE.Mesh(lapelGeo, lapelMat);
	rightLapel.scale.x = -1;
	rightLapel.position.set(-0.04, 0.92, 0.2);
	rightLapel.rotation.set(-0.18, -0.24, 0.14);
	rightLapel.name = 'RightLapel';
	group.add(rightLapel);

	// 5. Sleeves + cuffs
	const leftSleeveGeo = createSleeve(
		[
			new THREE.Vector3(0.28, 1.21, 0.0),
			new THREE.Vector3(0.41, 0.96, 0.02),
			new THREE.Vector3(0.47, 0.68, 0.06)
		],
		0.095,
		0.068
	);
	const leftSleeve = new THREE.Mesh(leftSleeveGeo, woolMat);
	leftSleeve.name = 'LeftSleeve';
	group.add(leftSleeve);

	const rightSleeveGeo = createSleeve(
		[
			new THREE.Vector3(-0.28, 1.21, 0.0),
			new THREE.Vector3(-0.41, 0.96, 0.02),
			new THREE.Vector3(-0.47, 0.68, 0.06)
		],
		0.095,
		0.068
	);
	const rightSleeve = new THREE.Mesh(rightSleeveGeo, woolMat);
	rightSleeve.name = 'RightSleeve';
	group.add(rightSleeve);

	// 6. Waist belt + gunmetal buckle
	const beltGeo = createLatheTorso(
		[
			[0.255, 0.7],
			[0.255, 0.77]
		],
		1.27,
		0.79
	);
	const belt = new THREE.Mesh(beltGeo, lapelMat);
	belt.name = 'WaistBelt';
	group.add(belt);

	const buckleShape = new THREE.Shape();
	buckleShape.moveTo(-0.04, -0.045);
	buckleShape.lineTo(0.04, -0.045);
	buckleShape.lineTo(0.04, 0.045);
	buckleShape.lineTo(-0.04, 0.045);
	buckleShape.closePath();
	const hole = new THREE.Path();
	hole.moveTo(-0.024, -0.028);
	hole.lineTo(0.024, -0.028);
	hole.lineTo(0.024, 0.028);
	hole.lineTo(-0.024, 0.028);
	hole.closePath();
	buckleShape.holes.push(hole);

	const buckleGeo = new THREE.ExtrudeGeometry(buckleShape, {
		depth: 0.014,
		bevelEnabled: true,
		bevelThickness: 0.004,
		bevelSize: 0.004,
		bevelSegments: 2
	});
	const buckle = new THREE.Mesh(buckleGeo, metalMat);
	buckle.position.set(0.0, 0.735, 0.2);
	buckle.name = 'BeltBuckle';
	group.add(buckle);

	// 7. Double-breasted buttons
	const buttonGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.01, 16);
	buttonGeo.rotateX(Math.PI / 2);
	for (const x of [-0.075, 0.075]) {
		for (const y of [0.85, 0.99, 1.11]) {
			const btn = new THREE.Mesh(buttonGeo, buttonMat);
			btn.position.set(x, y, 0.215);
			btn.name = `Button_${x}_${y}`;
			group.add(btn);
		}
	}

	return group;
}

function buildBomberJacket(): THREE.Group {
	const group = new THREE.Group();
	group.name = 'MidnightBomberJacket';

	const nylonMat = new THREE.MeshStandardMaterial({
		name: 'TechnicalNylon',
		color: 0x151d36,
		roughness: 0.42,
		metalness: 0.14
	});
	const ribMat = new THREE.MeshStandardMaterial({
		name: 'RibbedKnit',
		color: 0x0d1222,
		roughness: 0.85,
		metalness: 0.02
	});
	const violetMat = new THREE.MeshStandardMaterial({
		name: 'ElectricVioletLining',
		color: 0x6d28d9,
		roughness: 0.35,
		metalness: 0.2
	});
	const zipperMat = new THREE.MeshStandardMaterial({
		name: 'BrushedSteelZipper',
		color: 0xb6bfd6,
		roughness: 0.18,
		metalness: 0.94
	});

	// 1. Cropped ribbed waist band
	const hemGeo = createLatheTorso(
		[
			[0.24, 0.32],
			[0.245, 0.41]
		],
		1.22,
		0.76
	);
	group.add(new THREE.Mesh(hemGeo, ribMat));

	// 2. Puffed technical bomber torso
	const torsoGeo = createLatheTorso(
		[
			[0.25, 0.41],
			[0.31, 0.56],
			[0.32, 0.82],
			[0.29, 1.08],
			[0.22, 1.24],
			[0.115, 1.29]
		],
		1.25,
		0.8
	);
	group.add(new THREE.Mesh(torsoGeo, nylonMat));

	// 3. Ribbed bomber collar & violet inner lining
	const collarGeo = createLatheTorso(
		[
			[0.118, 1.27],
			[0.124, 1.35],
			[0.105, 1.35]
		],
		1.15,
		0.84
	);
	group.add(new THREE.Mesh(collarGeo, ribMat));

	const innerGeo = createLatheTorso(
		[
			[0.102, 1.2],
			[0.106, 1.33]
		],
		1.12,
		0.82
	);
	group.add(new THREE.Mesh(innerGeo, violetMat));

	// 4. Center metallic zipper track + puller
	const zipGeo = new THREE.BoxGeometry(0.022, 0.88, 0.025);
	const zip = new THREE.Mesh(zipGeo, zipperMat);
	zip.position.set(0, 0.79, 0.248);
	group.add(zip);

	const pullGeo = new THREE.BoxGeometry(0.018, 0.048, 0.022);
	const pull = new THREE.Mesh(pullGeo, zipperMat);
	pull.position.set(0, 1.2, 0.262);
	group.add(pull);

	// 5. Sculpted bomber sleeves + ribbed cuffs
	const lSleeve = createSleeve(
		[
			new THREE.Vector3(0.28, 1.15, 0),
			new THREE.Vector3(0.43, 0.9, 0.03),
			new THREE.Vector3(0.46, 0.61, 0.07)
		],
		0.11,
		0.075
	);
	group.add(new THREE.Mesh(lSleeve, nylonMat));

	const rSleeve = createSleeve(
		[
			new THREE.Vector3(-0.28, 1.15, 0),
			new THREE.Vector3(-0.43, 0.9, 0.03),
			new THREE.Vector3(-0.46, 0.61, 0.07)
		],
		0.11,
		0.075
	);
	group.add(new THREE.Mesh(rSleeve, nylonMat));

	// 6. Sleeve utility pocket
	const pocketGeo = new THREE.BoxGeometry(0.08, 0.13, 0.045);
	const pocket = new THREE.Mesh(pocketGeo, nylonMat);
	pocket.position.set(0.41, 0.95, 0.05);
	pocket.rotation.z = 0.22;
	group.add(pocket);

	return group;
}

function buildKnitHoodie(): THREE.Group {
	const group = new THREE.Group();
	group.name = 'AtelierKnitHoodie';

	const fleeceMat = new THREE.MeshStandardMaterial({
		name: 'HeavyweightFleece',
		color: 0x20222d,
		roughness: 0.92,
		metalness: 0.02
	});
	const ribMat = new THREE.MeshStandardMaterial({
		name: 'FleeceRibbing',
		color: 0x161822,
		roughness: 0.88,
		metalness: 0.02
	});
	const agletMat = new THREE.MeshStandardMaterial({
		name: 'VioletAnodizedAglet',
		color: 0x9333ea,
		roughness: 0.25,
		metalness: 0.88
	});

	// 1. Boxy architectural hoodie torso
	const torsoGeo = createLatheTorso(
		[
			[0.26, 0.28],
			[0.29, 0.38],
			[0.32, 0.72],
			[0.31, 1.05],
			[0.24, 1.24],
			[0.13, 1.29]
		],
		1.26,
		0.78
	);
	group.add(new THREE.Mesh(torsoGeo, fleeceMat));

	// 2. Ribbed hem
	const hemGeo = createLatheTorso(
		[
			[0.255, 0.2],
			[0.262, 0.29]
		],
		1.24,
		0.76
	);
	group.add(new THREE.Mesh(hemGeo, ribMat));

	// 3. Sculpted draped hood
	const hoodGeo = createLatheTorso(
		[
			[0.13, 1.27],
			[0.17, 1.38],
			[0.18, 1.54],
			[0.13, 1.65],
			[0.01, 1.68]
		],
		1.02,
		1.12
	);
	const hood = new THREE.Mesh(hoodGeo, fleeceMat);
	hood.position.set(0, 0, -0.03);
	group.add(hood);

	// 4. Dropped shoulder sleeves
	const lSleeve = createSleeve(
		[
			new THREE.Vector3(0.28, 1.15, 0),
			new THREE.Vector3(0.45, 0.86, 0.02),
			new THREE.Vector3(0.48, 0.56, 0.06)
		],
		0.115,
		0.075
	);
	group.add(new THREE.Mesh(lSleeve, fleeceMat));

	const rSleeve = createSleeve(
		[
			new THREE.Vector3(-0.28, 1.15, 0),
			new THREE.Vector3(-0.45, 0.86, 0.02),
			new THREE.Vector3(-0.48, 0.56, 0.06)
		],
		0.115,
		0.075
	);
	group.add(new THREE.Mesh(rSleeve, fleeceMat));

	// 5. Kangaroo pocket
	const pocketShape = new THREE.Shape();
	pocketShape.moveTo(-0.17, 0);
	pocketShape.lineTo(0.17, 0);
	pocketShape.lineTo(0.19, 0.14);
	pocketShape.lineTo(0.11, 0.26);
	pocketShape.lineTo(-0.11, 0.26);
	pocketShape.lineTo(-0.19, 0.14);
	pocketShape.closePath();

	const pocketGeo = new THREE.ExtrudeGeometry(pocketShape, {
		depth: 0.035,
		bevelEnabled: true,
		bevelThickness: 0.01,
		bevelSize: 0.008,
		bevelSegments: 2
	});
	const pocket = new THREE.Mesh(pocketGeo, ribMat);
	pocket.position.set(0, 0.34, 0.235);
	group.add(pocket);

	// 6. Drawstrings + anodized violet metal aglets
	for (const side of [-1, 1]) {
		const cordCurve = new THREE.CatmullRomCurve3([
			new THREE.Vector3(side * 0.045, 1.29, 0.12),
			new THREE.Vector3(side * 0.055, 1.12, 0.23),
			new THREE.Vector3(side * 0.048, 0.94, 0.25)
		]);
		const cordGeo = new THREE.TubeGeometry(cordCurve, 12, 0.007, 8, false);
		group.add(new THREE.Mesh(cordGeo, ribMat));

		const agletGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.032, 10);
		const aglet = new THREE.Mesh(agletGeo, agletMat);
		aglet.position.set(side * 0.048, 0.925, 0.25);
		group.add(aglet);
	}

	return group;
}

async function exportGlb(object: THREE.Object3D, outputPath: string) {
	const exporter = new GLTFExporter();
	const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
		exporter.parse(
			object,
			(result) => {
				if (result instanceof ArrayBuffer) {
					resolve(result);
				} else {
					reject(new Error('Expected binary ArrayBuffer from GLTFExporter'));
				}
			},
			(err) => reject(err),
			{ binary: true }
		);
	});
	fs.writeFileSync(outputPath, Buffer.from(buffer));
	console.log(`Generated ${outputPath} (${buffer.byteLength} bytes)`);
}

async function main() {
	const outDir = path.resolve(process.cwd(), 'static/models');
	fs.mkdirSync(outDir, { recursive: true });

	await exportGlb(buildTrenchCoat(), path.join(outDir, 'obsidian_trench_coat.glb'));
	await exportGlb(buildBomberJacket(), path.join(outDir, 'midnight_bomber_jacket.glb'));
	await exportGlb(buildKnitHoodie(), path.join(outDir, 'atelier_knit_hoodie.glb'));
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});
