import { Buffer } from 'node:buffer';
import { logger } from '@/logger';

// Shared by every route that renders the CTR new-post view (communities,
// posts, messages) - each needs the viewer's own uploaded-photo list up
// front to render it server-side (see newPostView.tsx's own doc comment
// for why this can't be fetched client-side via JS after the page loads).
const ACCOUNT_PROXY_INTERNAL = 'http://127.0.0.1:9191/internal/photos';

export type LibraryPhoto = {
	id: number;
	created_at: string;
};

export async function fetchLibraryPhotos(pid: number): Promise<LibraryPhoto[]> {
	try {
		const upstream = await fetch(`${ACCOUNT_PROXY_INTERNAL}/?pid=${pid}`);
		if (!upstream.ok) {
			return [];
		}
		const data = await upstream.json() as { ok: boolean; photos: LibraryPhoto[] };
		return data.photos ?? [];
	} catch (e) {
		logger.error(e, 'library-photos: account-proxy unreachable');
		return [];
	}
}

// Used when a post picks one of these photos (see posts.tsx's newPost) -
// fetches the raw JPEG bytes so they can be cropped server-side (see
// cropLibraryPhotoToScreenshot in images.ts). Only the owning pid's own
// photos are ever reachable here; account-proxy itself enforces that.
export async function fetchLibraryPhotoBytes(pid: number, id: string): Promise<Buffer | null> {
	try {
		const upstream = await fetch(`${ACCOUNT_PROXY_INTERNAL}/${id}/full?pid=${pid}`);
		if (!upstream.ok) {
			return null;
		}
		return Buffer.from(await upstream.arrayBuffer());
	} catch (e) {
		logger.error(e, 'library-photos: account-proxy unreachable');
		return null;
	}
}
