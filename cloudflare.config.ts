export default {
	worker: {
		name: 'fashionverse-3d',
		compatibilityDate: '2026-06-01',
		compatibilityFlags: ['nodejs_compat'],
		env: {
			DB: {
				type: 'd1',
				name: 'fashionverse-db'
			},
			MEDIA_BUCKET: {
				type: 'r2',
				name: 'fashionverse-media'
			}
		}
	}
};
