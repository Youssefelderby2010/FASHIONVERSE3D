import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
	disposeThreeObjectTree,
	validateGlbBuffer,
	validateGltfJsonText
} from '$lib/services/glbUtils';

test('All shipped static garment .glb files pass binary glTF v2 validation', () => {
	const modelsDir = path.resolve(process.cwd(), 'static/models');
	const files = fs.readdirSync(modelsDir).filter((f) => f.endsWith('.glb'));
	assert.ok(files.length >= 3, 'Expected at least 3 binary .glb files in static/models');

	for (const fileName of files) {
		const raw = fs.readFileSync(path.join(modelsDir, fileName));
		const buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
		const check = validateGlbBuffer(buf);
		assert.equal(check.valid, true, `${fileName} failed GLB check: ${check.errorEn}`);
		assert.equal(check.version, 2);
		assert.ok(check.byteLength > 10_000, `${fileName} unexpectedly small`);
	}
});

test('GLB & glTF validators reject corrupted or non-glTF payloads', () => {
	const badBuf = new TextEncoder().encode('NOT_A_GLB_FILE_PAYLOAD_123456').buffer;
	const glbCheck = validateGlbBuffer(badBuf);
	assert.equal(glbCheck.valid, false);

	const badGltf = validateGltfJsonText('{"hello": "world"}', 18);
	assert.equal(badGltf.valid, false);

	const okGltf = validateGltfJsonText(JSON.stringify({ asset: { version: '2.0' } }), 30);
	assert.equal(okGltf.valid, true);
});

test('disposeThreeObjectTree disposes geometries, materials, and textures cleanly', () => {
	const group = new THREE.Group();
	const geo = new THREE.BoxGeometry(1, 1, 1);
	const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
	const mat = new THREE.MeshStandardMaterial({ map: tex });

	let geoDisposed = false;
	let matDisposed = false;
	let texDisposed = false;

	const origGeoDispose = geo.dispose.bind(geo);
	geo.dispose = () => {
		geoDisposed = true;
		origGeoDispose();
	};
	const origMatDispose = mat.dispose.bind(mat);
	mat.dispose = () => {
		matDisposed = true;
		origMatDispose();
	};
	const origTexDispose = tex.dispose.bind(tex);
	tex.dispose = () => {
		texDisposed = true;
		origTexDispose();
	};

	const mesh = new THREE.Mesh(geo, mat);
	group.add(mesh);

	const stats = disposeThreeObjectTree(group);
	assert.equal(geoDisposed, true);
	assert.equal(matDisposed, true);
	assert.equal(texDisposed, true);
	assert.equal(stats.geometriesDisposed, 1);
	assert.equal(stats.materialsDisposed, 1);
	assert.equal(stats.texturesDisposed, 1);
});
