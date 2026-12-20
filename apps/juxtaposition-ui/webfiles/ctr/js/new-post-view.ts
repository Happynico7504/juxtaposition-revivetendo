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

var LIBRARY_PHOTO_WIDTH = 1280;
var LIBRARY_PHOTO_HEIGHT = 720;

// Cover-crops an already-loaded <img> to exactly 1280x720 and returns a
// base64 JPEG blob (no data: prefix) - mirrors web.js's
// onScreenshotFileChosen exactly, since that's what the server's
// validResolutions check in images.ts actually validates against.
function cropLibraryPhotoToScreenshotBlob(img: HTMLImageElement): string {
	var canvas = document.createElement('canvas');
	canvas.width = LIBRARY_PHOTO_WIDTH;
	canvas.height = LIBRARY_PHOTO_HEIGHT;
	var ctx = canvas.getContext('2d')!;

	var targetAspect = LIBRARY_PHOTO_WIDTH / LIBRARY_PHOTO_HEIGHT;
	var srcAspect = img.naturalWidth / img.naturalHeight;
	var sx = 0;
	var sy = 0;
	var sw = img.naturalWidth;
	var sh = img.naturalHeight;
	if (srcAspect > targetAspect) {
		sw = sh * targetAspect;
		sx = (img.naturalWidth - sw) / 2;
	} else {
		sh = sw / targetAspect;
		sy = (img.naturalHeight - sh) / 2;
	}
	ctx.drawImage(img, sx, sy, sw, sh, 0, 0, LIBRARY_PHOTO_WIDTH, LIBRARY_PHOTO_HEIGHT);

	var dataUrl = canvas.toDataURL('image/jpeg', 0.92);
	// TEMPORARY debug - blobLen came back 0, meaning dataUrl was already
	// empty (or just "data:,") before the substring even ran. See what
	// toDataURL actually returned, and whether PNG export (no quality
	// arg, much more commonly supported in constrained canvas
	// implementations) fares any better, to tell apart "JPEG export
	// unsupported" from "canvas export unsupported at all here".
	var pngDataUrl = canvas.toDataURL('image/png');
	cave.dialog_oneButton(
		'Debug',
		'jpgLen=' + dataUrl.length + ' jpgHead=' + dataUrl.substring(0, 24)
			+ ' pngLen=' + pngDataUrl.length + ' pngHead=' + pngDataUrl.substring(0, 24),
		'OK'
	);
	return dataUrl.substring(dataUrl.indexOf(',') + 1);
}

// Always-visible stack of already-uploaded photos, below the text/shot
// tabs - a popup/modal rendered poorly on this hardware's WebKit build
// (confirmed), so there's no open/close step at all, just a normal part
// of the page's own flow.
//
// Each one is a real <button>, already rendered server-side (see
// newPostView.tsx), not created here - a click listener on a bare
// <img>, and later a radio input appended by client JS, and even a
// radio input rendered server-side, all failed to be tappable or
// D-pad-reachable on this hardware in turn (confirmed on hardware,
// three times). A plain <button> is, same as the SD-card picker's own
// standalone button used to be. This just wires up the 'click' listener
// on what's already there, and tracks the selected one with a plain
// class (buttons have no native checked state like the radios above).
// TEMPORARY: on-hardware diagnostics for why taps still don't do
// anything. The real console has no visible console/devtools at all
// (debug.global.js is only served to non-console browsers), so the
// only way to see what's actually happening here is a native dialog -
// remove these cave.dialog_oneButton calls once this is root-caused.
function initLibraryPhotoGrid(page: Element, onPick: (blob: string, previewUrl: string, thumb: HTMLButtonElement) => void): void {
	var grid = page.querySelector('[data-library-photo-picker-grid]') as HTMLElement | null;
	if (!grid) {
		return;
	}
	try {
		var thumbs = grid.querySelectorAll('.library-photo-picker-thumb') as NodeListOf<HTMLButtonElement>;
		var wired = 0;
		thumbs.forEach((thumb) => {
			var id = parseInt(thumb.getAttribute('data-photo-id')!, 10);
			thumb.addEventListener('click', () => {
				cave.dialog_oneButton('Debug', 'tapped id=' + id, 'OK');
				pickPhoto(id, thumb);
			});
			wired++;
		});
		if (wired === 0) {
			cave.dialog_oneButton('Debug', 'grid found, 0 thumbs matched .library-photo-picker-thumb', 'OK');
		}
	} catch (e) {
		cave.dialog_oneButton('Debug error', 'init: ' + String(e), 'OK');
	}

	function pickPhoto(id: number, thumb: HTMLButtonElement): void {
		var full = new Image();
		full.onload = function () {
			try {
				var blob = cropLibraryPhotoToScreenshotBlob(full);
				onPick(blob, 'data:image/jpeg;base64,' + blob, thumb);
				cave.dialog_oneButton('Debug', 'pick ok id=' + id + ' blobLen=' + blob.length, 'OK');
			} catch (e) {
				cave.dialog_oneButton('Debug error', 'crop/pick id=' + id + ': ' + String(e), 'OK');
			}
		};
		full.onerror = function () {
			cave.dialog_oneButton('Debug error', 'full image load failed id=' + id, 'OK');
		};
		full.src = '/posts/library-photos/' + id + '/full';
	}
}

function initScreenshotControl(page: Element, ctab: Element): void {
	// The uploaded-photo row isn't tied to the live-capture shot tab below
	// at all - it's always rendered (see newPostView.tsx), so it can be
	// present even when the shot tab isn't (e.g. posting outside of any
	// matching running game, where shotMode is 'block'). Wire it up
	// unconditionally, before any early return below.
	//
	// The real <input type=file>'s native dialog never opens on tap, even
	// after the ChromeClient patch (confirmed on hardware), and the
	// native camera/gallery applet route (PNOTE_AP) never worked reliably
	// either, see patches/miiverse's history - so picking an uploaded
	// photo goes through this plain thumbnail row instead. shotUpload
	// stays a real but hidden file input, kept only for the submit-time
	// lls-populate path below (live top/bottom captures).
	// libraryPhotoBlob is a hidden field carrying the picked photo's
	// already-cropped JPEG, read by the existing body.screenshot path
	// server-side (same as web's own upload picker) - no server changes
	// needed for the actual post submission.
	var shotUpload = page.querySelector('[data-shot-upload]') as HTMLInputElement | null;
	var shotPreview = page.querySelector('[data-shot-preview]') as HTMLImageElement | null;
	var libraryPhotoBlob = page.querySelector('[data-library-photo-blob]') as HTMLInputElement | null;
	var libraryPhotoSelected: HTMLButtonElement | null = null;
	function clearLibraryPhotoSelection(): void {
		libraryPhotoSelected?.classList.remove('selected');
		libraryPhotoSelected = null;
		if (libraryPhotoBlob) {
			libraryPhotoBlob.value = '';
		}
	}
	initLibraryPhotoGrid(page, (blob, previewUrl, thumb) => {
		libraryPhotoBlob!.value = blob;
		shotUpload!.value = '';
		shotUpload!.removeAttribute('lls');
		if (shotPreview) {
			shotPreview.style.backgroundImage = `url(${previewUrl})`;
		}
		shots.forEach((s) => {
			s.checked = false;
		});
		if (shotClear) {
			shotClear.checked = false;
		}
		libraryPhotoSelected?.classList.remove('selected');
		thumb.classList.add('selected');
		libraryPhotoSelected = thumb;
	});
	if (shotUpload) {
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
			clearLibraryPhotoSelection();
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
		clearLibraryPhotoSelection();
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
		shotUpload!.click();
	});

	// reset/clear button
	if (shotClear) {
		shotClear.addEventListener('change', () => {
			if (shotPreview) {
				shotPreview.style.backgroundImage = '';
			}
			shotUpload!.removeAttribute('lls');
			shotUpload!.value = '';
			clearLibraryPhotoSelection();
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
