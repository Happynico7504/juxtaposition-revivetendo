import express from 'express';
import { logger } from '@/logger';

export const streetviewThumbnailRouter = express.Router();

// Wii Street U doesn't upload an actual screenshot - it embeds a Google
// Street View image URL (signed for Nintendo's long-dead "gme-nintendocoltd"
// enterprise account) in the post's app_data instead, so post.screenshot is
// always empty for this app and that embedded URL now 403s. This proxies the
// same keyless endpoint the Google Maps web client itself uses internally
// (streetviewpixels-pa.googleapis.com/v1/thumbnail, no API key needed,
// confirmed working 2026-12-16) using the panoid/yaw/pitch recovered from
// app_data, so the post view has something real to render.
const PANO_ID_RE = /^[A-Za-z0-9_-]{10,40}$/;

streetviewThumbnailRouter.get('/streetview-thumbnail', async (request, response) => {
	const panoid = typeof request.query.panoid === 'string' ? request.query.panoid : '';
	if (!PANO_ID_RE.test(panoid)) {
		response.sendStatus(400);
		return;
	}

	const yaw = Number.parseFloat(String(request.query.yaw ?? '0')) || 0;
	const pitch = Number.parseFloat(String(request.query.pitch ?? '0')) || 0;
	const width = Math.min(Math.max(Number.parseInt(String(request.query.w ?? '400'), 10) || 400, 1), 640);
	const height = Math.min(Math.max(Number.parseInt(String(request.query.h ?? '240'), 10) || 240, 1), 640);

	const params = new URLSearchParams({
		cb_client: 'maps_sv.tactile',
		panoid,
		w: String(width),
		h: String(height),
		yaw: String(yaw),
		pitch: String(pitch)
	});

	try {
		const upstream = await fetch(`https://streetviewpixels-pa.googleapis.com/v1/thumbnail?${params.toString()}`, {
			headers: { 'User-Agent': 'PretendoBridge-WiiStreetU/1.0' }
		});
		if (!upstream.ok) {
			response.sendStatus(upstream.status);
			return;
		}
		response.setHeader('Content-Type', upstream.headers.get('content-type') ?? 'image/jpeg');
		response.setHeader('Cache-Control', 'public, max-age=86400');
		response.send(Buffer.from(await upstream.arrayBuffer()));
	} catch (err) {
		logger.error(err, `streetview-thumbnail proxy failed for panoid=${panoid}`);
		response.sendStatus(502);
	}
});
