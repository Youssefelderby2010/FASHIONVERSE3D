import type * as THREE from 'three';

const GLB_MAGIC = 0x46546c67; // 'glTF' in little-endian ASCII

export interface GlbInspectionResult {
	valid: boolean;
	format: 'glb' | 'gltf';
	byteLength: number;
	version?: number;
	errorEn?: string;
	errorAr?: string;
}

export function validateGlbBuffer(buffer: ArrayBuffer): GlbInspectionResult {
	if (buffer.byteLength < 20) {
		return {
			valid: false,
			format: 'glb',
			byteLength: buffer.byteLength,
			errorEn: 'Invalid GLB file: file header is truncated.',
			errorAr: 'ملف GLB غير صالح: ترويسة الملف غير مكتملة.'
		};
	}

	const view = new DataView(buffer);
	const magic = view.getUint32(0, true);
	const version = view.getUint32(4, true);
	const declaredLength = view.getUint32(8, true);

	if (magic !== GLB_MAGIC) {
		return {
			valid: false,
			format: 'glb',
			byteLength: buffer.byteLength,
			errorEn: 'Invalid GLB file: missing binary glTF magic header.',
			errorAr: 'ملف GLB غير صالح: الترويسة الثنائية glTF غير موجودة.'
		};
	}

	if (version !== 2) {
		return {
			valid: false,
			format: 'glb',
			byteLength: buffer.byteLength,
			version,
			errorEn: `Unsupported glTF binary version (${version}). Version 2.0 is required.`,
			errorAr: `إصدار GLB (${version}) غير مدعوم. يلزم الإصدار 2.0.`
		};
	}

	if (declaredLength > buffer.byteLength || declaredLength < 20) {
		return {
			valid: false,
			format: 'glb',
			byteLength: buffer.byteLength,
			version,
			errorEn: 'Corrupted GLB file: declared byte length does not match file size.',
			errorAr: 'ملف GLB تالف: الطول المسجل لا يطابق حجم الملف.'
		};
	}

	return {
		valid: true,
		format: 'glb',
		byteLength: buffer.byteLength,
		version
	};
}

export function validateGltfJsonText(text: string, byteLength: number): GlbInspectionResult {
	try {
		const parsed = JSON.parse(text) as { asset?: { version?: string } };
		if (!parsed || typeof parsed !== 'object' || !parsed.asset?.version) {
			return {
				valid: false,
				format: 'gltf',
				byteLength,
				errorEn: 'Invalid glTF JSON: missing required "asset.version" field.',
				errorAr: 'ملف glTF غير صالح: حقل asset.version مفقود.'
			};
		}
		return {
			valid: true,
			format: 'gltf',
			byteLength
		};
	} catch {
		return {
			valid: false,
			format: 'gltf',
			byteLength,
			errorEn: 'Invalid glTF file: unable to parse JSON.',
			errorAr: 'ملف glTF غير صالح: تعذر قراءة صيغة JSON.'
		};
	}
}

export interface DisposalStats {
	geometriesDisposed: number;
	materialsDisposed: number;
	texturesDisposed: number;
}

export function disposeThreeObjectTree(root: THREE.Object3D): DisposalStats {
	const stats: DisposalStats = {
		geometriesDisposed: 0,
		materialsDisposed: 0,
		texturesDisposed: 0
	};

	const seenGeometries = new Set<THREE.BufferGeometry>();
	const seenMaterials = new Set<THREE.Material>();
	const seenTextures = new Set<THREE.Texture>();

	root.traverse((child) => {
		const mesh = child as THREE.Mesh;
		if (mesh.geometry && !seenGeometries.has(mesh.geometry)) {
			seenGeometries.add(mesh.geometry);
			mesh.geometry.dispose();
			stats.geometriesDisposed += 1;
		}
		if (mesh.material) {
			const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
			for (const mat of mats) {
				if (!mat || seenMaterials.has(mat)) continue;
				seenMaterials.add(mat);
				for (const key of Object.keys(mat)) {
					const val = (mat as unknown as Record<string, unknown>)[key];
					if (val && typeof val === 'object' && 'isTexture' in val) {
						const tex = val as THREE.Texture;
						if (!seenTextures.has(tex)) {
							seenTextures.add(tex);
							tex.dispose();
							stats.texturesDisposed += 1;
						}
					}
				}
				mat.dispose();
				stats.materialsDisposed += 1;
			}
		}
	});

	return stats;
}
