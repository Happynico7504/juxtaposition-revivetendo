import { communitiesRouter } from '@/services/juxt-web/routes/console/communities';
import { showRouter } from '@/services/juxt-web/routes/console/show';
import { postsRouter } from '@/services/juxt-web/routes/console/posts';
import { userPageRouter } from '@/services/juxt-web/routes/console/userpage';
import { feedRouter } from '@/services/juxt-web/routes/console/feed';
import { notificationRouter } from '@/services/juxt-web/routes/console/notifications';
import { messagesRouter } from '@/services/juxt-web/routes/console/messages';
import { webAccountRouter } from '@/services/juxt-web/routes/console/webAccount';
import { topicsRouter } from '@/services/juxt-web/routes/console/topics';
import { loginRouter } from '@/services/juxt-web/routes/web/login';
import { staticRouter } from '@/services/juxt-web/routes/console/static';
import { entrypointRouter } from '@/services/juxt-web/routes/console/entrypoint';
import { streetviewThumbnailRouter } from '@/services/juxt-web/routes/console/streetviewThumbnail';
import { baseAdminRouter } from '@/services/juxt-web/routes/admin';
import { wscPlayersRouter } from '@/services/juxt-web/routes/console/wscPlayers';

export const routes = {
	PORTAL_SHOW: showRouter,
	PORTAL_COMMUNITIES: communitiesRouter,
	PORTAL_USER: userPageRouter,
	PORTAL_POST: postsRouter,
	PORTAL_FEED: feedRouter,
	PORTAL_NEWS: notificationRouter,
	PORTAL_MESSAGES: messagesRouter,
	WEB_ACCOUNT: webAccountRouter,
	PORTAL_TOPICS: topicsRouter,
	WEB_LOGIN: loginRouter,
	ADMIN: baseAdminRouter,
	STATIC: staticRouter,
	ENTRYPOINT: entrypointRouter,
	STREETVIEW_THUMBNAIL: streetviewThumbnailRouter,
	WSC_PLAYERS: wscPlayersRouter
};
