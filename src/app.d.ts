// Cloudflare Workers / Pages environment bindings for D1, R2, ImageKit, and server-only API credentials.
export interface VerifiedSession {
	userId: string;
	email: string;
	displayName: string;
	ownedTenantIds: string[];
	activeTenantId: string;
	iat: number;
	exp: number;
}

declare global {
	namespace App {
		interface Error { message: string; }
		interface Locals { session: VerifiedSession | null; }
		interface Platform {
			env?: {
				DB?: D1DatabaseLike;
				MEDIA_BUCKET?: R2BucketLike;
				IMAGEKIT_PUBLIC_KEY?: string;
				IMAGEKIT_PRIVATE_KEY?: string;
				IMAGEKIT_URL_ENDPOINT?: string;
				SESSION_SECRET?: string;
				TRYON_API_URL?: string;
				TRYON_API_KEY?: string;
				GEMINI_API_KEY?: string;
			};
			context?: { waitUntil(promise: Promise<unknown>): void };
		}
		interface PageData {}
		interface PageState {}
	}
}

export interface D1PreparedStatementLike {
	bind(...values: unknown[]): D1PreparedStatementLike;
	first<T = unknown>(colName?: string): Promise<T | null>;
	run<T = unknown>(): Promise<{ success: boolean; results?: T[]; meta?: Record<string, unknown> }>;
	all<T = unknown>(): Promise<{ results: T[]; success: boolean }>;
}
export interface D1DatabaseLike {
	prepare(query: string): D1PreparedStatementLike;
	batch<T = unknown>(statements: D1PreparedStatementLike[]): Promise<T[]>;
}
export interface R2ObjectLike {
	key: string;
	size: number;
	httpMetadata?: { contentType?: string };
	arrayBuffer(): Promise<ArrayBuffer>;
	body?: ReadableStream<Uint8Array>;
}
export interface R2BucketLike {
	get(key: string): Promise<R2ObjectLike | null>;
	put(key: string, value: ArrayBuffer | Uint8Array | ReadableStream | string, options?: { httpMetadata?: { contentType?: string }; customMetadata?: Record<string, string> }): Promise<R2ObjectLike | null>;
	delete(keys: string | string[]): Promise<void>;
}
export {};
