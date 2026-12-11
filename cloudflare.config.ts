export default {
	worker: {
		name: 'fashionverse3',
		compatibilityDate: '2026-06-01',
		compatibilityFlags: ['nodejs_compat'],
		env: {
			DB: {
				type: 'd1',
				name: 'fashionverse-db'
			}
		}
	}
};
