import { ctabOnShown } from './controls/ctabs';
import { LOAD_ON_COMPOSE_KEY, PENDING_UPLOAD_KEY, readSavedPost } from './saved-posts';

export function initNewPostView(): void {
	var page = document.querySelector('#add-post-page');
	if (!page) {
		return;
	}
	var ctab = page.querySelector('[data-ctabs-control]')!;

	// paintings
	var memo_image = page.querySelector('img#memo-img-input')! as HTMLImageElement;
	var memo_input = page.querySelector('input[name="painting"]')! as HTMLInputElement;
	function memo(): void {
		cave.memo_open();
		if (!cave.memo_hasValidImage()) {
			return;
		}

		var image_data = cave.memo_getImageBmp();
		memo_image.src = 'data:image/bmp;base64,' + image_data;
		memo_input.value = image_data;
	}
	// Let click animations finish playing before calling memo open
	function delayedMemo(): void {
		setTimeout(memo, 75);
	}
	memo_image.addEventListener('click', delayedMemo);
	ctabOnShown(ctab, 'painting', delayedMemo);

	initScreenshotControl(page, ctab);
	initSavedPostPreload(page, memo_image, memo_input);
}

// If the community page handed off a saved post (see saved-posts.ts), fill the form
// with it as soon as this page loads.
function initSavedPostPreload(page: Element, memo_image: HTMLImageElement, memo_input: HTMLInputElement): void {
	var key = cave.lls_getItem(LOAD_ON_COMPOSE_KEY);
	if (!key) {
		return;
	}
	cave.lls_removeItem(LOAD_ON_COMPOSE_KEY);

	var post = readSavedPost(key);
	if (!post) {
		return;
	}

	var feelingInputs = page.querySelectorAll('input[name="feeling_id"]') as NodeListOf<HTMLInputElement>;
	var postTypeInputs = page.querySelectorAll('input[name="_post_type"]') as NodeListOf<HTMLInputElement>;
	var bodyInput = page.querySelector('textarea[name="body"]') as HTMLTextAreaElement;
	var spoilerInput = page.querySelector('input[name="spoiler"]') as HTMLInputElement;
	var shotUpload = page.querySelector('[data-shot-upload]') as HTMLInputElement | null;
	var shotPreview = page.querySelector('[data-shot-preview]') as HTMLElement | null;

	function setPostType(value: string): void {
		postTypeInputs.forEach((input) => {
			input.checked = input.value === value;
			input.dispatchEvent(new Event('change'));
		});
	}

	feelingInputs.forEach((input) => {
		input.checked = input.value === String(post!.feeling);
	});

	spoilerInput.checked = !!post.spoiler;
	spoilerInput.dispatchEvent(new Event('change'));

	if (post.text !== null && post.text !== undefined) {
		bodyInput.value = post.text;
		bodyInput.dispatchEvent(new Event('input'));
		setPostType('body');
	} else if (post.paint) {
		memo_image.src = 'data:image/bmp;base64,' + post.paint;
		memo_input.value = post.paint;
		setPostType('painting');
	}

	if (post.screenShotKey && shotUpload) {
		shotUpload.setAttribute('lls', post.screenShotKey);
		if (shotPreview) {
			shotPreview.style.backgroundImage = `url(${cave.lls_getPath(post.screenShotKey)})`;
		}
	}

	page.addEventListener('submit', () => {
		cave.lls_setItem(PENDING_UPLOAD_KEY, key);
	});
}

function initScreenshotControl(page: Element, ctab: Element): void {
	// The SD card photo picker (shotUpload) isn't tied to the live-capture
	// shot tab below at all - it's always rendered (see newPostView.tsx), so
	// it can be present even when the shot tab isn't (e.g. posting outside of
	// any matching running game, where shotMode is 'block'). Wire it up
	// unconditionally, before any early return below.
	var shotUpload = page.querySelector('[data-shot-upload]') as HTMLInputElement | null;
	var shotPreview = page.querySelector('[data-shot-preview]') as HTMLImageElement | null;
	// The wrapper div, not shotUpload itself - NetFront ignores background/
	// border styling on a real file input, so the visible "selected" state
	// toggles on the plain div/span sitting visually behind/around it (see
	// newPostView.tsx) instead.
	var shotFileLabel = page.querySelector('#shot-file-label') as HTMLElement | null;
	if (shotUpload) {
		// A real, always-tappable <input type=file> sitting right next to the
		// spoiler checkbox (see newPostView.tsx), not a separate control whose
		// handler calls .click() on it elsewhere - NetFront only opens the
		// native file dialog from user activation on the element actually
		// tapped. A 'change' here during normal editing can only come from
		// that real dialog - the lls-populate path below never fires it, and
		// the only other place shotUpload is click()ed is the submit handler
		// below, by which point editing is already done.
		shotUpload.addEventListener('change', () => {
			if (!shotUpload.files || shotUpload.files.length === 0) {
				return;
			}
			shotUpload.removeAttribute('lls');
			if (shotPreview) {
				shotPreview.style.backgroundImage = `url(${URL.createObjectURL(shotUpload.files[0])})`;
			}
			shots.forEach((s) => {
				s.checked = false;
			});
			if (shotClear) {
				shotClear.checked = false;
			}
			if (shotFileLabel) {
				shotFileLabel.classList.add('selected');
			}
		});
	}

	// screenshots
	var shot_tab = page.querySelector('[data-shot-mode]') as HTMLElement | null;
	// radios - may be empty if the live-capture tab above isn't rendered
	var shots = page.querySelectorAll('[data-shot]') as NodeListOf<HTMLInputElement>;
	var shotClear = page.querySelector('[data-shot-clear]') as HTMLInputElement | null;
	if (shot_tab === null || !shotUpload) {
		return;
	}
	var shotMode = shot_tab.getAttribute('data-shot-mode')!;

	// A game can disable live screen capture (anti-spoiler/anti-piracy) - that
	// only applies to the top/bottom buttons, which capture that game's own
	// screen. Picking an unrelated photo from the SD card doesn't touch the
	// game's screen at all, so it stays available either way.
	var liveCaptureEnabled = !(shotMode === 'allow' && !cave.capture_isEnabled());
	if (!liveCaptureEnabled) {
		shots.forEach((s) => {
			s.style.display = 'none';
		});
	}

	// top/bottom screen picker
	function pickShot(e: Event): void {
		var me = e.currentTarget as HTMLInputElement;
		var lls = me.getAttribute('data-lls')!;

		if (shotPreview) {
			shotPreview.style.backgroundImage = `url(${cave.lls_getPath(lls)})`;
		}
		// Clear out any real SD-card pick sitting in shotUpload.value first -
		// otherwise the submit-time click() below, now that lls is set again,
		// would reopen the file dialog on top of a file that's still there.
		shotUpload!.value = '';
		shotUpload!.setAttribute('lls', lls);
		if (shotFileLabel) {
			shotFileLabel.classList.remove('selected');
		}
	}
	shots.forEach(s => s.addEventListener('change', pickShot));

	// has to be enabled at submission - only for a top/bottom pick though
	// (marked by the lls attribute pickShot sets above): that's what makes
	// clicking shotUpload silently pull in the capture instead of opening a
	// real file dialog. A real SD-card pick (below) is already sitting in
	// shotUpload.files from the user's own earlier interactive pick, so
	// clicking again here would just pointlessly reopen that dialog.
	page.addEventListener('submit', () => {
		if (!shotUpload!.hasAttribute('lls')) {
			return;
		}
		// Fidget with disabled to keep it out of the D-pad navigation
		shotUpload!.disabled = false;
		shotUpload!.focus();
		shotUpload!.click();
		shotUpload!.blur();
	});

	// reset/clear button
	if (shotClear) {
		shotClear.addEventListener('change', () => {
			if (shotPreview) {
				shotPreview.style.backgroundImage = '';
			}
			shotUpload!.removeAttribute('lls');
			shotUpload!.value = '';
			if (shotFileLabel) {
				shotFileLabel.classList.remove('selected');
			}
		});
	}

	// actually populate the images after page load (laggy)
	function shot(e: Event): void {
		if (!liveCaptureEnabled) {
			e.currentTarget?.removeEventListener(e.type, shot);
			return;
		}
		shots.forEach((s) => {
			var num = parseInt(s.getAttribute('data-shot')!);
			var lls = s.getAttribute('data-lls')!;

			cave.lls_setCaptureImage(lls, num);
			s.style.backgroundImage = `url(${cave.lls_getPath(lls)})`;
		});

		// no need to call more than once per load
		e.currentTarget?.removeEventListener(e.type, shot);
	}

	ctabOnShown(ctab, 'shot', shot);
}
