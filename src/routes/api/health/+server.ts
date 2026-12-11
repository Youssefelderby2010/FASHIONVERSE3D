import { json, type RequestHandler } from '@sveltejs/kit';
import { inspectCloudflarePlatform } from '$lib/server/cloudflare';

export const GET: RequestHandler = async ({ platform }) => {
	const status = await inspectCloudflarePlatform(platform);
	return json(status);
};
