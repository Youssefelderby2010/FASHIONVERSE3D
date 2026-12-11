import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('app.html early head script upgrades configurable getter-only prototype fetch to getter/setter', () => {
	const html = fs.readFileSync(path.join(process.cwd(), 'src/app.html'), 'utf8');
	const match = html.match(/<script>([\s\S]*?)<\/script>/);
	assert.ok(match, 'Expected head guard script in src/app.html');

	const hostCalls: string[] = [];
	const proto = {};
	Object.defineProperty(proto, 'fetch', {
		configurable: true,
		enumerable: true,
		get() {
			return function hostFetch(url: string) {
				hostCalls.push(url);
				return Promise.resolve({ ok: true, url });
			};
		}
	});
	const fakeWindow = Object.create(proto);
	const fn = new Function('window', match[1]);
	fn(fakeWindow);

	// Assigning fakeWindow.fetch in strict mode must now succeed instead of throwing TypeError
	const wrapped = (u: string) => fakeWindow.fetch(u);
	assert.doesNotThrow(() => {
		'use strict';
		fakeWindow.fetch = (url: string) => {
			hostCalls.push(`wrapped:${url}`);
			return Promise.resolve({ ok: true, url });
		};
	});
	assert.equal(typeof wrapped, 'function');
	void fakeWindow.fetch('/api/health');
	assert.deepEqual(hostCalls, ['wrapped:/api/health']);
});

test('vite.config.ts safe fetch plugin handles non-configurable getter-only window.fetch without throwing', () => {
	const fetcherSource = fs.readFileSync(
		path.join(process.cwd(), 'node_modules/@sveltejs/kit/src/runtime/client/fetcher.js'),
		'utf8'
	);
	const viteConfig = fs.readFileSync(path.join(process.cwd(), 'vite.config.ts'), 'utf8');
	const preambleMatch = viteConfig.match(/const SAFE_WINDOW_PREAMBLE = `([\s\S]*?)`;/);
	assert.ok(preambleMatch, 'Expected SAFE_WINDOW_PREAMBLE in vite.config.ts');

	// Verify fetcher.js only assigns window.fetch at known strict-mode locations
	assert.ok(fetcherSource.includes('window.fetch = (input, init) => {'));

	// Simulate locked non-configurable getter-only window.fetch (like strict iframe shims)
	const calledWith: string[] = [];
	const lockedWindow = {};
	Object.defineProperty(lockedWindow, 'fetch', {
		configurable: false,
		enumerable: true,
		get() {
			return function lockedHostFetch(input: string) {
				calledWith.push(input);
				return Promise.resolve({ ok: true, input });
			};
		}
	});

	const originalGlobalWindow = (globalThis as Record<string, unknown>).window;
	(globalThis as Record<string, unknown>).window = lockedWindow;
	try {
		const runner = new Function(
			`'use strict';
			${preambleMatch[1]}
			const native_fetch = window.fetch;
			let wrapperRan = false;
			window.fetch = (input, init) => {
				wrapperRan = true;
				return native_fetch(input, init);
			};
			const res = window.fetch('/api/products');
			return { wrapperRan, res };`
		);
		const out = runner() as { wrapperRan: boolean; res: Promise<unknown> };
		assert.equal(out.wrapperRan, true);
		assert.deepEqual(calledWith, ['/api/products']);
	} finally {
		if (originalGlobalWindow === undefined) {
			delete (globalThis as Record<string, unknown>).window;
		} else {
			(globalThis as Record<string, unknown>).window = originalGlobalWindow;
		}
	}
});
