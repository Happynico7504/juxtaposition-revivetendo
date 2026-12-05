/**
 * Creates the Wii Karaoke U (EU) Miiverse community, using the real game's own
 * bundled artwork (meta/iconTex.tga for the icon, content/meta/bootTvTex.tga for
 * the header banner) - same approach Pretendo's own Miiverse uses for real
 * title communities, rather than made-up/placeholder art.
 *
 * Run from apps/miiverse-api with:
 *   npx tsx scripts/createWiiKaraokeCommunity.ts
 */
import fs from 'node:fs';
import { Gravity, ImageMagick, MagickColors, MagickFormat } from '@imagemagick/magick-wasm';
import { connect } from '@/database';
import { Community } from '@/models/community';
import { uploadIcons, uploadHeaders, initImageProcessing } from '@/images';
import { generateCommunityId } from '@/services/internal/utils/communities';
import { setupS3 } from '@/s3';
import { logger } from '@/logger';

const NAME = 'Wii Karaoke U';
const DESCRIPTION = 'The official community for Wii Karaoke U.';
const OWNER = 1435853600; // NicoChristmann4
// Real Nintendo Wii U title ID for the EU release (0005000010149600), decimal.
const TITLE_ID = '1407375153337856';

const ICON_TGA = '/home/nico/wiikaraokeu/meta/iconTex.tga';
const BANNER_TGA = '/home/nico/wiikaraokeu/meta/bootTvTex.tga';

function tgaToPng(path: string): Buffer {
	return ImageMagick.read(fs.readFileSync(path), 'TGA', (image) => image.write(MagickFormat.Png, Buffer.from));
}

// Same approach as seedWscAllRegions.ts's toCtrHeaderPng/toWupHeaderPng: resize
// to fill the target, then white-pad (never crop/distort) out to the exact
// dimensions uploadHeaders()'s processCtrHeader/processWupHeader require.
function toCtrHeaderPng(buf: Buffer): Buffer {
	return ImageMagick.read(buf, (image) => {
		const targetHeight = 220;
		const targetWidth = Math.round((image.width / image.height) * targetHeight);
		image.resize(targetWidth, targetHeight);
		image.backgroundColor = MagickColors.White;
		image.extent(400, 220, Gravity.Center);
		return image.write(MagickFormat.Png, Buffer.from);
	});
}

function toWupHeaderPng(buf: Buffer): Buffer {
	return ImageMagick.read(buf, (image) => {
		const targetHeight = 180;
		const targetWidth = Math.round((image.width / image.height) * targetHeight);
		image.resize(targetWidth, targetHeight);
		image.backgroundColor = MagickColors.White;
		image.extent(1280, 180, Gravity.Center);
		return image.write(MagickFormat.Png, Buffer.from);
	});
}

async function main(): Promise<void> {
	await connect();
	await initImageProcessing();
	setupS3();

	if (await Community.exists({ title_id: TITLE_ID })) {
		logger.info(`A community for title_id ${TITLE_ID} already exists, nothing to do`);
		process.exit(0);
	}

	const communityId = await generateCommunityId();
	const iconPng = tgaToPng(ICON_TGA);
	const bannerPng = tgaToPng(BANNER_TGA);

	const icons = await uploadIcons({ icon: iconPng, communityId });
	const headers = await uploadHeaders({
		ctr_header: toCtrHeaderPng(bannerPng),
		wup_header: toWupHeaderPng(bannerPng),
		communityId
	});
	if (!icons || !headers) {
		throw new Error('uploading the images failed');
	}

	const community = await Community.create({
		platform_id: 0, // Wii U only - Wii Karaoke U never had a 3DS release
		name: NAME,
		description: DESCRIPTION,
		open: true,
		allows_comments: true,
		type: 0, // Main Community
		parent: null,
		owner: OWNER,
		created_at: new Date(),
		empathy_count: 0,
		followers: 0,
		has_shop_page: 0,
		icon: icons.tgaBlob,
		ctr_header: headers.ctr,
		wup_header: headers.wup,
		icon_paths: {
			32: icons.icon32,
			48: icons.icon48,
			64: icons.icon64,
			96: icons.icon96,
			128: icons.icon128
		},
		title_id: [TITLE_ID],
		community_id: communityId,
		olive_community_id: communityId,
		is_recommended: 0,
		app_data: '',
		shot_mode: 'allow',
		shot_extra_title_id: []
	});
	logger.success(`Created "${NAME}" [${community.olive_community_id}] with title_id ${TITLE_ID}`);
	process.exit(0);
}

main().catch((err) => {
	logger.error(err, 'creating the Wii Karaoke U community failed');
	process.exit(1);
});
