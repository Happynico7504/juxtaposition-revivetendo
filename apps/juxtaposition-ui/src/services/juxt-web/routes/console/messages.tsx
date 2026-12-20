import crypto from 'crypto';
import express from 'express';
import { Snowflake as snowflake } from 'node-snowflake';
import { z } from 'zod';
import multer from 'multer';
import { config } from '@/config';
import { database } from '@/database';
import { uploadPainting, uploadScreenshot } from '@/images';
import { CONVERSATION } from '@/models/conversation';
import { POST } from '@/models/post';
import { REPORT } from '@/models/report';
import { CtrMessagesView } from '@/services/juxt-web/views/ctr/messages';
import { CtrMessageThreadView } from '@/services/juxt-web/views/ctr/messageThread';
import { PortalMessagesView } from '@/services/juxt-web/views/portal/messages';
import { PortalMessageThreadView } from '@/services/juxt-web/views/portal/messageThread';
import { WebMessagesView } from '@/services/juxt-web/views/web/messages';
import { WebMessageThreadView } from '@/services/juxt-web/views/web/messageThread';
import { getInvalidPostRegex, getUserAccountData } from '@/util';
import { parseReq } from '@/services/juxt-web/routes/routeUtils';
import { fetchLibraryPhotos } from '@/services/juxt-web/libraryPhotos';
import { CtrNewPostPage } from '@/services/juxt-web/views/ctr/newPostView';
import { PortalNewPostPage } from '@/services/juxt-web/views/portal/newPostView';
import { CtrReportPostPage } from '@/services/juxt-web/views/ctr/reportPostView';
import { PortalReportPostPage } from '@/services/juxt-web/views/portal/reportPostView';
import type { PaintingUrls, ScreenshotUrls } from '@/images';
import type { NewPostViewProps } from '@/services/juxt-web/views/web/newPostView';

const storage = multer.memoryStorage();
const upload = multer({ storage });

export const messagesRouter = express.Router();

messagesRouter.get('/', async function (req, res) {
	const { auth } = parseReq(req);
	const selfPid = auth().pid;
	const conversations = await database.getConversations(selfPid);

	// Mii nicknames aren't unique - two different people can share one, which
	// makes their conversations indistinguishable (and look like duplicates)
	// if only the nickname is shown. Resolve the real PNID per conversation
	// partner so the "@username" line actually disambiguates them.
	const otherPids = new Set<number>();
	for (const convo of conversations) {
		for (const convoUser of convo.users) {
			if (convoUser.pid && convoUser.pid !== selfPid) {
				otherPids.add(convoUser.pid);
			}
		}
	}
	const usernames: Record<number, string> = {};
	await Promise.all([...otherPids].map(async (pid) => {
		try {
			const account = await getUserAccountData(pid);
			usernames[pid] = account.username;
		} catch {
			// Leave unresolved - views fall back to the Mii nickname.
		}
	}));

	res.jsxForDirectory({
		web: <WebMessagesView conversations={conversations} usernames={usernames} />,
		portal: <PortalMessagesView conversations={conversations} usernames={usernames} />,
		ctr: <CtrMessagesView conversations={conversations} usernames={usernames} />
	});
});

messagesRouter.post('/new', upload.none(), async function (req, res) {
	// TODO add body validation
	const { auth } = parseReq(req);
	const authCtx = auth();
	let conversation = await database.getConversationByID(req.body.community_id);
	const user2 = await getUserAccountData(req.body.message_to_pid);
	const postId = await generatePostUID(21);
	if (!authCtx.user.mii) {
		throw new Error('No mii found on user');
	}
	if (req.body.community_id === 0) {
		return res.sendStatus(404);
	}
	if (!conversation) {
		if (!authCtx.user || !user2) {
			return res.sendStatus(422);
		}
		const document = {
			id: snowflake.nextId(),
			users: [
				{
					pid: authCtx.pid,
					official: (authCtx.user.accessLevel >= 2),
					read: true
				},
				{
					pid: user2.pid,
					official: (user2.accessLevel >= 2),
					read: false
				}
			]
		};
		const newConversations = new CONVERSATION(document);
		await newConversations.save();
		conversation = await database.getConversationByID(document.id);
	}
	if (!conversation) {
		return res.sendStatus(404);
	}
	if (req.body.body === '' && req.body.painting === '' && req.body.screenshot === '') {
		res.status(422);
		return res.redirect(`/friend_messages/${conversation.id}`);
	}
	let paintings: PaintingUrls | null = null;
	if (req.body._post_type === 'painting' && req.body.painting) {
		paintings = await uploadPainting({
			blob: req.body.painting,
			autodetectFormat: false,
			isBmp: req.body.bmp === 'true',
			pid: authCtx.pid,
			postId
		});
		if (paintings === null) {
			res.status(422);
			return res.renderError({
				code: 422,
				message: 'Upload failed. Please try again later.'
			});
		}
	}
	let screenshots: ScreenshotUrls | null = null;
	if (req.body.screenshot) {
		screenshots = await uploadScreenshot({
			blob: req.body.screenshot,
			pid: authCtx.pid,
			postId
		});
		if (screenshots === null) {
			res.status(422);
			return res.renderError({
				code: 422,
				message: 'Upload failed. Please try again later.'
			});
		}
	}

	let miiFace;
	switch (parseInt(req.body.feeling_id)) {
		case 1:
			miiFace = 'smile_open_mouth.png';
			break;
		case 2:
			miiFace = 'wink_left.png';
			break;
		case 3:
			miiFace = 'surprise_open_mouth.png';
			break;
		case 4:
			miiFace = 'frustrated.png';
			break;
		case 5:
			miiFace = 'sorrow.png';
			break;
		default:
			miiFace = 'normal_face.png';
			break;
	}
	const body = req.body.body;
	if (body && getInvalidPostRegex().test(body)) {
		// TODO - Log this error
		return res.sendStatus(422);
	}

	if (body && body.length > 280) {
		// TODO - Log this error
		return res.sendStatus(422);
	}

	const document = {
		community_id: conversation.id,
		screen_name: authCtx.user.mii.name,
		body: body,
		painting: paintings?.blob ?? '',
		painting_img: paintings?.img ?? '',
		painting_big: paintings?.big ?? '',
		screenshot: screenshots?.full ?? '',
		screenshot_big: screenshots?.big ?? '',
		screenshot_length: screenshots?.fullLength ?? 0,
		screenshot_thumb: screenshots?.thumb ?? '',
		screenshot_aspect: screenshots?.aspect ?? '',
		country_id: authCtx.paramPackData ? authCtx.paramPackData.country_id : 49,
		created_at: new Date(),
		feeling_id: req.body.feeling_id,
		id: postId,
		is_autopost: 0,
		is_spoiler: (req.body.spoiler) ? 1 : 0,
		is_app_jumpable: req.body.is_app_jumpable,
		language_id: req.body.language_id,
		mii: authCtx.user.mii.data,
		mii_face_url: `${config.cdnDomain}/mii/${authCtx.pid}/${miiFace}`,
		pid: authCtx.pid,
		platform_id: authCtx.paramPackData ? authCtx.paramPackData.platform_id : 0,
		region_id: authCtx.paramPackData ? authCtx.paramPackData.region_id : 2,
		verified: (authCtx.user.accessLevel >= 2),
		message_to_pid: req.body.message_to_pid
	};
	const newPost = new POST(document);
	await newPost.save();
	let postPreviewText;
	if (document.painting) {
		postPreviewText = 'sent a Drawing';
	} else if (document.body.length > 25) {
		postPreviewText = document.body.substring(0, 25) + '...';
	} else {
		postPreviewText = document.body;
	}
	await conversation.newMessage(postPreviewText, user2.pid);
	return res.redirect(`/friend_messages/${conversation.id}`);
});

messagesRouter.get('/new/:pid', async function (req, res) {
	const { auth } = parseReq(req);
	const authCtx = auth();
	const user2 = await getUserAccountData(parseInt(req.params.pid));
	if (!authCtx.user || !user2) {
		return res.sendStatus(422);
	}
	if (!authCtx.user.mii) {
		throw new Error('No mii found on user');
	}
	let conversation = await database.getConversationByUsers([authCtx.pid, user2.pid]);
	if (conversation) {
		return res.redirect(`/friend_messages/${conversation.id}`);
	}
	const document = {
		id: snowflake.nextId(),
		users: [
			{
				pid: authCtx.user.pid,
				official: (authCtx.user.accessLevel >= 2),
				read: true
			},
			{
				pid: user2.pid,
				official: (user2.accessLevel >= 2),
				read: false
			}
		]
	};
	const newConversations = new CONVERSATION(document);
	await newConversations.save();
	conversation = await database.getConversationByID(document.id);
	if (!conversation) {
		return res.sendStatus(404);
	}

	const newMessage = {
		screen_name: authCtx.user.mii.name,
		body: `${authCtx.user.mii.name} started a new chat!`,
		created_at: new Date(),
		id: await generatePostUID(21),
		mii: authCtx.user.mii.data,
		mii_face_url: `${config.cdnDomain}/mii/${authCtx.pid}/normal_face.png`,
		pid: authCtx.pid,
		verified: (authCtx.user.accessLevel >= 2),
		parent: null,
		community_id: conversation.id,
		message_to_pid: user2.pid
	};
	const newPost = new POST(newMessage);
	newPost.save();
	await conversation.newMessage(`${authCtx.user.mii.name} started a new chat!`, user2.pid);
	res.redirect(`/friend_messages/${conversation.id}`);
});

messagesRouter.get('/:message_id', async function (req, res) {
	const { auth } = parseReq(req);
	const authCtx = auth();
	const conversation = await database.getConversationByID(req.params.message_id.toString());
	if (!conversation) {
		return res.sendStatus(404);
	}
	const user2 = conversation.users[0].pid === authCtx.pid ? conversation.users[1] : conversation.users[0];
	if (authCtx.pid !== conversation.users[0].pid && authCtx.pid !== conversation.users[1].pid) {
		return res.redirect('/');
	}
	const messages = await database.getConversationMessages(conversation.id, 200, 0);

	await conversation.markAsRead(authCtx.pid);
	res.jsxForDirectory({
		web: <WebMessageThreadView conversation={conversation} otherUser={user2} messages={messages} />,
		portal: <PortalMessageThreadView conversation={conversation} otherUser={user2} messages={messages} />,
		ctr: <CtrMessageThreadView conversation={conversation} otherUser={user2} messages={messages} />
	});
});

messagesRouter.get('/:message_id/create', async function (req, res) {
	const { params, auth } = parseReq(req, {
		params: z.object({
			message_id: z.string()
		})
	});

	const conversation = await database.getConversationByID(params.message_id);
	if (!conversation || conversation.users.length < 2) {
		return res.sendStatus(404);
	}

	// Get the conversation member who *isn't* us
	const partner = conversation.users[0].pid !== auth().pid ? conversation.users[0] : conversation.users[1];
	const libraryPhotos = await fetchLibraryPhotos(auth().pid);

	const props: NewPostViewProps = {
		id: conversation.id,
		pid: partner.pid,
		messagePid: partner.pid,
		url: `/friend_messages/new`,
		show: 'message-page',
		shotMode: 'allow',
		libraryPhotos
	};
	res.jsxForDirectory({
		ctr: <CtrNewPostPage {...props} />,
		portal: <PortalNewPostPage {...props} />
	});
});

messagesRouter.get('/:message_id/:post_id/report', async function (req, res) {
	const { params, auth } = parseReq(req, {
		params: z.object({
			message_id: z.string(),
			post_id: z.string()
		})
	});

	const conversation = await database.getConversationByID(params.message_id);
	if (!conversation || (auth().pid !== conversation.users[0].pid && auth().pid !== conversation.users[1].pid)) {
		return res.sendStatus(404);
	}

	const message = await POST.findOne({ id: params.post_id, community_id: params.message_id });
	if (!message) {
		return res.sendStatus(404);
	}

	const props = {
		id: params.post_id,
		action: `/friend_messages/${params.message_id}/${params.post_id}/report`
	};
	res.jsxForDirectory({
		ctr: <CtrReportPostPage {...props} />,
		portal: <PortalReportPostPage {...props} />
	});
});

messagesRouter.post('/:message_id/:post_id/report', upload.none(), async function (req, res) {
	const { params, body, auth } = parseReq(req, {
		params: z.object({
			message_id: z.string(),
			post_id: z.string()
		}),
		body: z.object({
			reason: z.string(),
			message: z.string().default('')
		})
	});

	const conversation = await database.getConversationByID(params.message_id);
	if (!conversation || (auth().pid !== conversation.users[0].pid && auth().pid !== conversation.users[1].pid)) {
		return res.sendStatus(404);
	}

	const message = await POST.findOne({ id: params.post_id, community_id: params.message_id });
	if (!message) {
		return res.sendStatus(404);
	}

	const duplicate = await database.getDuplicateReports(auth().pid, params.post_id);
	if (duplicate) {
		return res.redirect(`/friend_messages/${params.message_id}`);
	}

	const reportDoc = {
		pid: message.pid,
		reported_by: auth().pid,
		post_id: params.post_id,
		reason: body.reason,
		message: body.message,
		created_at: new Date()
	};
	const reportObj = new REPORT(reportDoc);
	await reportObj.save();

	return res.redirect(`/friend_messages/${params.message_id}`);
});

async function generatePostUID(length: number): Promise<string> {
	let id = Buffer.from(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(length * 2))), 'binary').toString('base64').replace(/[+/]/g, '').substring(0, length);
	const inuse = await POST.findOne({ id });
	id = (inuse ? await generatePostUID(length) : id);
	return id;
}
