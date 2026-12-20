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
						// NetFront's native file-select dialog for an <input
						// type=file> never actually opens on tap, even after the
						// ChromeClient patch (confirmed on hardware), so there's no
						// point presenting this as a real file input to the user -
						// picking an uploaded photo instead happens via the plain
						// thumbnail row below the text box (library-photo-picker-grid
						// further down), not through this (invisible) slot at all.
						// shotUpload is still queried by its data-shot-upload
						// attribute, kept around only for the live-capture
						// (top/bottom) submit-time lls-populate path below, which
						// still needs a real file input to work.
						<>
							<input
								type="file"
								name="shot"
								data-shot-upload="1"
								hidden
							/>
							<input
								type="hidden"
								name="library_photo_id"
								data-library-photo-id="1"
							/>
						</>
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
				{/*
					Rendered server-side, not fetched/appended by client JS
					after the page loads (an element inserted into the DOM
					after the page's initial layout never became tappable or
					D-pad-reachable on this hardware, confirmed - radio
					inputs included, even though that's the pattern the
					top/bottom shot picker above uses successfully when
					it's present from the start).

					A real <button>, not a radio input - same reasoning as
					the SD-card picker's own standalone button (see
					.shot-picker-standalone's history): a styled,
					appearance:none radio still wasn't D-pad-reachable here,
					while a plain <button> is.
				*/}
				<div className="library-photo-picker-grid" data-library-photo-picker-grid="1">
					{props.libraryPhotos?.map(p => (
						<button
							key={p.id}
							type="button"
							className="library-photo-picker-thumb"
							data-photo-id={p.id}
							style={{ backgroundImage: `url(/posts/library-photos/${p.id}/thumb)` }}
						/>
					))}
				</div>
				{props.errorText ? <p className="error-text">{props.errorText}</p> : null}
				<input id="message_to_pid" type="hidden" name="message_to_pid" value={props.messagePid ?? undefined} />
				<input
					type="submit"
					id="submit"
					className="post-button"
				/>
			</form>
			{/*
				Plain text, not a link - tapping an <a> here would make
				OLV's own (much more restricted) webview try to navigate
				and validate 3dsphotos.nicoch.net's cert itself, which it
				doesn't trust (confirmed on hardware). Same reason the Web
				Access page never links out either: the user switches to
				the real browser via the Home Menu on their own.
			*/}
			<p className="manage-photos-link">
				{T.str('new_post.manage_photos')}
			</p>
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
