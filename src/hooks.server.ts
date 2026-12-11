import type { Handle } from '@sveltejs/kit/hooks';
import { SESSION_COOKIE_NAME, verifySessionToken } from '$lib/server/auth';

export const handle: Handle = async ({ event, resolve }) => {
	const token = event.cookies.get(SESSION_COOKIE_NAME);
	event.locals.session = await verifySessionToken(token, event.platform);
	return resolve(event);
};
