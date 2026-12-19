import type { InferSchemaType } from 'mongoose';
import type { PostSchema } from '@/models/post';
import type { ParamPack } from '@/types/common/param-pack';
import type { Community, CommunityShotMode, Post, Self } from '@/api/generated';

export function isPostingAllowed(community: Community, user: Self, parentPost: InferSchemaType<typeof PostSchema> | Post | null): boolean {
	const isReply = !!parentPost;
	const isPublicPostableCommunity = community.type >= 0 && community.type < 2;
	const isOpenCommunity = community.permissions.open;

	const isCommunityAdmin = community.adminPids.includes(user.pid);
	const isUserLimitedFromPosting = !user.permissions.posting;
	const hasAccessLevelRequirement = isReply
		? user.permissions.accessLevel >= community.permissions.minimum_new_comment_access_level
		: user.permissions.accessLevel >= community.permissions.minimum_new_post_access_level;

	if (isUserLimitedFromPosting) {
		return false;
	}

	if (isCommunityAdmin) {
		return true; // admins can always post (if not limited)
	}

	if (!hasAccessLevelRequirement) {
		return false;
	}

	return isReply ? isOpenCommunity : isPublicPostableCommunity;
}

export function getShotMode(community: Community, pack: ParamPack | null): CommunityShotMode {
	if (pack === null) {
		return 'block';
	}

	// Shots only on matching communities
	if (!community.titleIds.includes(pack.title_id) &&
		!community.extraShotTitleIds?.includes(pack.title_id)) {
		return 'block';
	}

	return community.shotMode;
}

// getShotMode's "does this match the community's own game" check exists for a
// live capture of whatever game happens to be running on a console - it makes
// no sense for a photo picked from a file at upload time, since there's no
// running game's title to match in the first place (and on web there's no
// ParamPack at all: consoleAuth.tsx is the only place that ever sets
// request.paramPackData to anything but undefined, so routing a web upload
// through getShotMode would always see pack === undefined and always return
// 'block'). Used for: whether to show a file-upload picker (ctr's SD card
// photo button, web's screenshot picker) and whether the server accepts an
// uploaded screenshot - regardless of platform, and regardless of what game
// (if any) happens to be running, since the server can't tell a file-picked
// upload apart from a live-captured one at the wire level anyway.
export function getFileUploadShotMode(community: Community): CommunityShotMode {
	return community.shotMode;
}
