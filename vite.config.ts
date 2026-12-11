import path from 'node:path';
import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, type Plugin } from 'vite';

function createSafeSvelteKitFetchPlugin(): Plugin {
	const SAFE_WINDOW_PREAMBLE = `const window = (() => {
	const realWin = typeof globalThis.window !== 'undefined' ? globalThis.window : undefined;
	if (!realWin) return realWin;
	let fallbackFetch = typeof realWin.fetch === 'function' ? realWin.fetch.bind(realWin) : realWin.fetch;
	return new Proxy(Object.create(null), {
		has(_target, prop) {
			return prop in realWin;
		},
		get(_target, prop) {
			if (prop === 'fetch') {
				if (fallbackFetch) return fallbackFetch;
				const liveFetch = Reflect.get(realWin, 'fetch', realWin);
				return typeof liveFetch === 'function' ? liveFetch.bind(realWin) : liveFetch;
			}
			return Reflect.get(realWin, prop, realWin);
		},
		set(_target, prop, value) {
			if (prop === 'fetch') {
				if (typeof value === 'function') {
					fallbackFetch = value;
				}
				try {
					let cursor = realWin;
					let activeDesc;
					while (cursor && !activeDesc) {
						activeDesc = Object.getOwnPropertyDescriptor(cursor, 'fetch');
						cursor = Object.getPrototypeOf(cursor);
					}
					const own = Object.getOwnPropertyDescriptor(realWin, 'fetch');
					if (!activeDesc || activeDesc.writable || activeDesc.set) {
						realWin.fetch = value;
						return true;
					}
					if (!own || own.configurable) {
						let current = value;
						Object.defineProperty(realWin, 'fetch', {
							configurable: true,
							enumerable: activeDesc.enumerable !== false,
							get: () => current,
							set: (next) => {
								if (typeof next === 'function') current = next;
							}
						});
						return true;
					}
				} catch {
					// Host window.fetch is non-configurable getter-only; fallbackFetch preserves SvelteKit behavior locally
				}
				return true;
			}
			return Reflect.set(realWin, prop, value, realWin);
		}
	});
})();
`;

	return {
		name: 'fv3d-sveltekit-safe-fetch',
		enforce: 'pre',
		transform(code, id) {
			const normalized = id.split('?')[0].replace(/\\/g, '/');
			if (!normalized.endsWith('@sveltejs/kit/src/runtime/client/fetcher.js')) {
				return null;
			}
			if (code.includes('fallbackFetch')) {
				return null;
			}
			// Insert after static ESM imports so module syntax remains valid
			const importMatches = [...code.matchAll(/^import\s+[\s\S]*?;\s*$/gm)];
			const insertAt =
				importMatches.length > 0
					? (importMatches[importMatches.length - 1].index ?? 0) +
						importMatches[importMatches.length - 1][0].length
					: 0;
			return {
				code: `${code.slice(0, insertAt)}\n${SAFE_WINDOW_PREAMBLE}\n${code.slice(insertAt)}`,
				map: null
			};
		}
	};
}

export default defineConfig({
	plugins: [
		createSafeSvelteKitFetchPlugin(),
		tailwindcss(),
		sveltekit({
			adapter: adapter()
		})
	],
	resolve: {
		dedupe: ['svelte'],
		alias: {
			$lib: path.resolve(import.meta.dirname, 'src/lib')
		}
	},
	optimizeDeps: {
		exclude: ['svelte', 'svelte/*'],
		include: [
			'@lucide/svelte',
			'clsx',
			'devalue',
			'esm-env',
			'@sveltejs/kit > devalue',
			'@sveltejs/kit > esm-env',
			'three',
			'three/examples/jsm/controls/OrbitControls.js',
			'three/examples/jsm/environments/RoomEnvironment.js',
			'three/examples/jsm/loaders/GLTFLoader.js',
			'three/examples/jsm/loaders/DRACOLoader.js'
		]
	},
	server: {
		port: 3000,
		host: '0.0.0.0',
		hmr: process.env.DISABLE_HMR !== 'true',
		watch: process.env.DISABLE_HMR === 'true' ? null : {}
	}
});
