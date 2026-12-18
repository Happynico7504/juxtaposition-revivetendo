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

// web never sends a ParamPack (consoleAuth.tsx is the only place that sets
// request.paramPackData to anything but undefined), so getShotMode's "does this
// match the community's own game" check - meant for a live capture of whatever
// game happens to be running on a console - would always see pack === undefined
// and either crash or (if guarded with `?? null`) always return 'block'. A web
// screenshot is picked from a file at upload time, not a capture of a running
// game, so there's no title to match in the first place: use the community's own
// configured policy directly instead of routing through that check at all.
export function getShotModeForDirectory(directory: string | undefined, community: Community, pack: ParamPack | null | undefined): CommunityShotMode {
	if (directory === 'web') {
		return community.shotMode;
	}
	return getShotMode(community, pack ?? null);
}
