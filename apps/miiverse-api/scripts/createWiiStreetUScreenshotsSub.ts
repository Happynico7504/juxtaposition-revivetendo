/**
 * Creates the "Screenshots" sub-community under the existing top-level "Wii
 * Street U" community. The game's own client code (MargeFile03.js,
 * Miiverse._onDownloadCommunitySuccess) only sets _hasCommunityID = true when
 * the official sub-community list for this title_id contains an entry whose
 * app_data equals Config.Miiverse.COMMUNITY_APP_DATA ("bookmark", see
 * MargeFile10.js) - the top-level community itself is never matched, only a
 * child of it (same app_data-matching pattern WSC uses for its regional club
 * codes, see seedWscAllRegions.ts). Without this sub-community, "Post to
 * Miiverse" always reports the community doesn't exist, even though the
 * top-level community (and its listing) works fine.
 *
 * Run from apps/miiverse-api with:
 *   npx tsx scripts/createWiiStreetUScreenshotsSub.ts
 */
import { connect } from '@/database';
import { Community } from '@/models/community';
import { generateCommunityId } from '@/services/internal/utils/communities';
import { setupS3 } from '@/s3';
import { logger } from '@/logger';

const NAME = 'Screenshots';
const DESCRIPTION = 'Street View screenshots from Wii Street U.';
const PARENT_TITLE_ID = '1407375153242368'; // Wii Street U EUR title_id

async function main(): Promise<void> {
	await connect();
	setupS3();

	const parent = await Community.findOne({ title_id: PARENT_TITLE_ID, parent: null });
	if (!parent) {
		throw new Error(`No top-level community found for title_id ${PARENT_TITLE_ID}`);
	}

	if (await Community.exists({ parent: parent.olive_community_id, app_data: 'bookmark' })) {
		logger.info('A "bookmark" sub-community already exists under Wii Street U, nothing to do');
		process.exit(0);
	}

	const communityId = await generateCommunityId();

	const community = await Community.create({
		platform_id: parent.platform_id,
		name: NAME,
		description: DESCRIPTION,
		open: true,
		allows_comments: true,
		type: 1, // Sub-Community
		parent: parent.olive_community_id,
		owner: parent.owner,
		created_at: new Date(),
		empathy_count: 0,
		followers: 0,
		has_shop_page: 0,
		icon: parent.icon,
		ctr_header: parent.ctr_header,
		wup_header: parent.wup_header,
		icon_paths: parent.icon_paths,
		title_id: parent.title_id,
		community_id: communityId,
		olive_community_id: communityId,
		is_recommended: 0,
		// app_data on the wire is always base64 (universal nn::olv convention -
		// see project_wsc_club_info_115_9999), but the padded buffer layout inside
		// it ([3 leading nulls][text][2 trailing nulls]) is WSC's OWN matcher
		// convention, not universal - WSC reads a fixed byte offset, Wii Street U's
		// client (MargeFile03.js) does a plain c.appDataString === "bookmark", so
		// the decoded bytes must be exactly "bookmark" with no padding.
		app_data: 'Ym9va21hcms=', // base64("bookmark")
		shot_mode: parent.shot_mode,
		shot_extra_title_id: parent.shot_extra_title_id
	});
	logger.success(`Created "${NAME}" [${community.olive_community_id}] under parent [${parent.olive_community_id}]`);
	process.exit(0);
}

main().catch((err) => {
	logger.error(err, 'creating the Wii Street U Screenshots sub-community failed');
	process.exit(1);
});
