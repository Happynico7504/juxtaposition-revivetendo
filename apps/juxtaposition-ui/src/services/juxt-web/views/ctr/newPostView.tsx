import { useUrl } from '@/services/juxt-web/views/common/hooks/useUrl';
import { useUser } from '@/services/juxt-web/views/common/hooks/useUser';
import { T } from '@/services/juxt-web/views/common/components/T';
import { CtrPageBody, CtrRoot } from '@/services/juxt-web/views/ctr/root';
import { useCache } from '@/services/juxt-web/views/common/hooks/useCache';
import { CtrPageTitledHeader } from '@/services/juxt-web/views/ctr/components/CtrPageHeader';
import { CtrPostComposeFields } from '@/services/juxt-web/views/ctr/components/CtrPostComposeFields';
import { CtrTabView } from '@/services/juxt-web/views/ctr/controls/ctabs';
import type { ReactNode } from 'react';
import type { NewPostViewProps } from '@/services/juxt-web/views/web/newPostView';

export function CtrNewPostView(props: NewPostViewProps): ReactNode {
	const url = useUrl();
	const user = useUser();
	const cache = useCache();
	const header = props.community ? url.ctrHeader(props.community) : undefined;
	const name = props.name ?? cache.getUserName(props.pid ?? 0);
	return (
		<div id="add-post-page" className="add-post-page official-user-post">
			<CtrPageTitledHeader
				header={header}
				data-toolbar-mode="wide"
				data-toolbar-message={T.str('new_post.post_to', { user: name })}
			>
				<T k="new_post.post_to" values={{ user: name ?? '' }} />
			</CtrPageTitledHeader>
			<form method="post" action={props.url} id="posts-form" className="posts-form" data-is-own-title="1" data-is-identified="1" encType="multipart/form-data">
				<input type="hidden" name="community_id" value={props.id} />
				<input type="hidden" name="bmp" value="true" />
				<CtrPostComposeFields
					userPid={user.pid}
					shotPicker={(
						// Not tab-gated like the live-capture shot tab below, and not
						// gated on shotMode/community policy at all - an SD card photo
						// isn't tied to a specific community or running game, so it's
						// always available, same as on web. Gets its own full-width row
						// (see CtrPostComposeFields), not squeezed into the tab-button
						// row or the free space beside the feeling selector - neither
						// had room for NetFront to render anything for this. The real
						// <input type="file"> sits on top (absolutely positioned, same
						// size, opacity:0 - not display:none, which would remove it from
						// hit-testing) over a plain styled span underneath, since
						// NetFront won't style a file input's own native chrome
						// directly. It's the SAME input the shot tab below hands to
						// cave.lls_setCaptureImage for a live capture - querying it by
						// its data-shot-upload attribute doesn't care where in the DOM
						// it physically sits.
						<div className="shot-picker-standalone" id="shot-file-label" title={T.str('new_post.pick_photo')}>
							<span className="shot-picker-standalone-label">
								<T k="new_post.pick_photo" />
							</span>
							<input type="file" name="shot" data-shot-upload="1" accept="image/*" capture className="shot-file-input" />
						</div>
					)}
				>
					{props.shotMode !== 'block'
						? (
								<CtrTabView name="_post_type" value="shot" sprite="sp-shot-input" data-shot-mode={props.shotMode}>
									<div id="shot-preview" data-shot-preview="1"></div>

									<div className="shot-picker">
										<input type="radio" name="shot-type" className="shot top" data-shot="1" data-lls="shot-top" />
										<input type="radio" name="shot-type" className="shot btm" data-shot="0" data-lls="shot-btm" />
										<div id="shot-clear">
											<div className="sprite sp-clear centred" />
											<input type="radio" name="shot-type" data-shot-clear="1" />
										</div>
									</div>
								</CtrTabView>
							)
						: null }
				</CtrPostComposeFields>
				{props.errorText ? <p className="error-text">{props.errorText}</p> : null}
				<input id="message_to_pid" type="hidden" name="message_to_pid" value={props.messagePid ?? undefined} />
				<input
					type="submit"
					id="submit"
					className="post-button"
				/>
			</form>
		</div>
	);
}

export function CtrNewPostPage(props: NewPostViewProps): ReactNode {
	const cache = useCache();
	const name = props.name ?? cache.getUserName(props.pid ?? 0);
	return (
		<CtrRoot title={T.str('new_post.post_to', { user: name })}>
			<CtrPageBody>
				<CtrNewPostView {...props} />
			</CtrPageBody>
		</CtrRoot>
	);
}
