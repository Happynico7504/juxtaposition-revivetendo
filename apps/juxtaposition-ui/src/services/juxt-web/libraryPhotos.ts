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
