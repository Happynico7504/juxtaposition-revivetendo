import { popupItemCb, setupPopup } from './menus';
import { initReportForm, reportPost } from './reports';
import { POST, GET } from './xhr';
import { deletePostById } from './api';
import { initYeahButton } from './post';
import { initSearchForm } from './components/ui/WebSearchForm';

setInterval(checkForUpdates, 30000);

function initNavBar() {
	const els = document.querySelectorAll('#nav-menu > li');
	if (!els) {
		return;
	}
	for (let i = 0; i < els.length; i++) {
		els[i].addEventListener('click', function (e) {
			const el = e.currentTarget;
			for (let i = 0; i < els.length; i++) {
				if (els[i].classList.contains('selected')) {
					els[i].classList.remove('selected');
				}
			}
			el.classList.add('selected');
		});
	}
}

function initTabs() {
	const els = document.querySelectorAll('.tab-button');
	if (!els) {
		return;
	}
	for (let i = 0; i < els.length; i++) {
		els[i].removeEventListener('click', tabs);
		els[i].addEventListener('click', tabs);
	}
	function tabs(e) {
		e.preventDefault();
		const el = e.currentTarget;
		const child = el.children[0];

		for (let i = 0; i < els.length; i++) {
			if (els[i].classList.contains('selected')) {
				els[i].classList.remove('selected');
			}
		}
		el.classList.add('selected');

		GET(child.getAttribute('href') + '?pjax=true', function a(data) {
			const response = data.response;
			if (response && data.status === 200) {
				document.getElementsByClassName('tab-body')[0].innerHTML = data.response;
				window.history.pushState({ url: child.href, title: '', scrollPos: [0, 0] }, '', child.href);
				initPosts();
				initMorePosts();
			}
		});
	}
}

function initPopupMenus() {
	document.querySelectorAll('.post-hamburger').forEach((menu) => {
		const button = menu.parentElement;
		setupPopup(button);

		const post = menu.getAttribute('data-post');
		const reportBase = menu.getAttribute('data-report-base');

		popupItemCb(menu.querySelector('[data-action="report"]'), (_item, _ev) => {
			reportPost(post, reportBase);
		});
		popupItemCb(menu.querySelector('[data-action="delete"]'), async (item, _ev) => {
			const moderator = item.getAttribute('data-moderator');
			let reason = '';
			if (moderator === 'true') {
				reason = prompt('Provide explanation for removing post:');
			} else {
				reason =
					confirm('Are you sure you want to delete your post? This cannot be undone.')
						? ''
						: null;
			}

			if (reason == null) {
				return; // User canceled
			}
			deletePostById(post, reason, (result) => {
				if (result.status !== 200) {
					return alert(`Post was not able to be deleted. Please try again later. (${result.status})`);
				}

				alert('Post has been deleted');
				if (moderator === true) {
					window.location.href = result.nextUrl;
				}
			});
		});
		popupItemCb(menu.querySelector('[data-action="copy"]'), (_item, _ev) => {
			copyToClipboard(`${window.location.origin}/posts/${post}`);
		});
	});
}

function initPosts() {
	initYeahButton(document);
	initPopupMenus();
}
function initMorePosts() {
	const els = document.querySelectorAll('#load-more[data-href]');
	for (let i = 0; i < els.length; i++) {
		els[i].addEventListener('click', function (e) {
			const el = e.currentTarget;
			// Prevent re-entering this handler. Can happen e.g. with macOS scroll events, see #349
			el.disabled = true;
			GET(el.getAttribute('data-href'), function a(data) {
				const response = data.response;
				if (response && data.status === 200) {
					el.parentElement.outerHTML = data.response;
					initPosts();
					initMorePosts();
				} else {
					el.parentElement.remove();
				}
			});
		});
	}
}
function initPostModules() {
	const els = document.querySelectorAll('[data-module-show]');
	console.log(els);
	if (!els) {
		return;
	}
	for (let i = 0; i < els.length; i++) {
		els[i].addEventListener('click', function (e) {
			const el = e.currentTarget;
			const show = el.getAttribute('data-module-show');
			const hide = el.getAttribute('data-module-hide');
			const header = el.getAttribute('data-header');
			const menu = el.getAttribute('data-menu');
			if (!show || !hide) {
				return;
			}
			document.getElementById(hide).style.display = 'none';
			document.getElementById(show).style.display = '';
			if (header === 'true') {
				document.getElementById('title').style.display = '';
			} else {
				document.getElementById('title').style.display = 'none';
			}
			if (menu === 'true') {
				document.getElementById('nav-menu').style.display = '';
			} else {
				document.getElementById('nav-menu').style.display = 'none';
			}
			initNewPost();
		});
	}
}
function initPostEmotion() {
	const els = document.querySelectorAll('input[data-mii-face-url]');
	if (!els) {
		return;
	}
	for (let i = 0; i < els.length; i++) {
		els[i].addEventListener('click', function (e) {
			const el = e.currentTarget;
			document.getElementById('mii-face').src = el.getAttribute('data-mii-face-url');
		});
	}
}
function initNewPost() {
	initPostEmotion();
}

function initAll() {
	initNavBar();
	initTabs();
	initPosts();
	initSearchForm();
	initMorePosts();
	initPostModules();
	initReportForm();
	initToast();
}

console.debug('Document initialized:' + window.location.href);
document.addEventListener('DOMContentLoaded', function () {
	initAll();
});

function follow(el) {
	if (el.disabled) {
		return;
	}

	const id = el.getAttribute('data-community-id');
	const count = document.getElementById('followers');
	const params = 'id=' + id;

	el.disabled = true;
	el.classList.toggle('selected');
	el.ariaPressed = !el.ariaPressed;

	POST(el.getAttribute('data-url'), params, (data) => {
		const response = JSON.parse(data.response);
		if (!response || response.status !== 200) {
			return Toast('Unable to follow. Please try again later.');
		}
		el.disabled = false;
		count.innerText = response.follower_count;
		if (response.action === 'follow') {
			el.classList.add('selected');
			el.ariaPressed = true;
		} else {
			el.classList.remove('selected');
			el.ariaPressed = false;
		}
	});
}
window.follow = follow;
window.reportPost = reportPost;

function checkForUpdates() {
	const xhttp = new XMLHttpRequest();
	xhttp.onreadystatechange = function () {
		if (this.readyState === 4 && this.status === 200) {
			const notificationObj = JSON.parse(this.responseText);
			const news = document.getElementById('news-badge');

			/* Check for Notifications */
			if (notificationObj.notification_count > 0 && notificationObj.notification_count < 99) {
				news.innerHTML = notificationObj.notification_count;
				news.style.display = 'unset';
			} else if (notificationObj.notification_count >= 99) {
				news.innerHTML = '99+';
				news.style.display = 'unset';
			} else {
				news.innerHTML = '';
				news.style.display = 'none';
			}
		}
	};
	xhttp.open('GET', '/users/notifications.json', true);
	xhttp.send();
}

window.onscroll = function (_ev) {
	if ((window.innerHeight + window.scrollY) >= document.body.scrollHeight && document.getElementById('load-more')) {
		document.getElementById('load-more').click();
	}
};

function copyToClipboard(text) {
	const inputc = document.getElementsByTagName('header')[0].appendChild(document.createElement('input'));
	inputc.value = text;
	inputc.focus();
	inputc.select();
	document.execCommand('copy');
	inputc.parentNode.removeChild(inputc);
	Toast('Copied to clipboard.');
}

function Toast(text, ms) {
	const x = document.getElementById('toast');
	x.innerText = text;
	x.className = 'show';
	startHideToast(ms ? ms : 3000);
}

function initToast() {
	const x = document.getElementById('toast');
	if (!x) {
		return; // No toast on screen
	}
	const attr = x.getAttribute('data-show');
	if (!attr) {
		return; // Nothing to do
	}

	x.removeAttribute('data-show');
	setTimeout(() => Toast(x.innerText, 20000), 100); // Show after a delay so it shows an animation
}

function startHideToast(ms) {
	setTimeout(function () {
		const x = document.getElementById('toast');
		x.className = x.className.replace('show', '');
	}, ms);
}

function downloadURI(uri, name) {
	const link = document.createElement('a');
	link.download = name;
	link.href = uri;
	document.body.appendChild(link);
	link.click();
	document.body.removeChild(link);
}
window.downloadURI = downloadURI;

function openText() {
	const textArea = document.getElementById('new-post-text');
	const paintingArea = document.getElementById('new-post-memo');
	const paintingOverlay = document.getElementById('painting-wrapper');

	if (!textArea || !paintingArea || !paintingOverlay) {
		return;
	}

	textArea.style.display = '';
	paintingArea.style.display = 'none';
	paintingOverlay.style.display = 'none';
}
window.openText = openText;

function newPainting(clear) {
	const textArea = document.getElementById('new-post-text');
	const paintingArea = document.getElementById('new-post-memo');
	const paintingOverlay = document.getElementById('painting-wrapper');
	const c = document.getElementById('painting');

	if (!textArea || !paintingArea || !paintingOverlay) {
		return;
	}

	if (clear) {
		/* global clearCanvas -- defined from painting.js */
		clearCanvas();
	}

	textArea.style.display = 'none';
	paintingArea.style.display = 'flex';
	paintingOverlay.style.display = '';

	// eslint-disable-next-line no-unused-vars -- Modifies scale from painting.js
	/* global scale:writeable -- defined from painting.js */
	window.scale = c.getBoundingClientRect().width / 320;
}
window.newPainting = newPainting;

function closePainting(save) {
	const paintingArea = document.getElementById('new-post-memo');
	const paintingOverlay = document.getElementById('painting-wrapper');
	const memo = document.getElementById('memo');
	const memoValue = document.getElementById('memo-value');
	const c = document.getElementById('painting');

	if (!paintingOverlay || !paintingArea || !memo || !memoValue) {
		return;
	}

	if (save) {
		const dataUrl = c.toDataURL();
		memo.src = dataUrl;
		memoValue.value = dataUrl.substring(dataUrl.indexOf(',') + 1);
	}

	paintingOverlay.style.display = 'none';
}
window.closePainting = closePainting;

const SCREENSHOT_WIDTH = 1280;
const SCREENSHOT_HEIGHT = 720;

// Web has no native in-game screenshot capture (unlike ctr/portal, which read
// a live screenshot straight off the console) - the user instead picks an
// arbitrary image file here, which this cover-crops to exactly 1280x720
// client-side, since the server's validResolutions check (see images.ts)
// requires an exact match and won't resize itself.
function onScreenshotFileChosen(input) {
	const file = input.files && input.files[0];
	if (!file) {
		return;
	}

	const reader = new FileReader();
	reader.onload = function () {
		const img = new Image();
		img.onload = function () {
			const canvas = document.createElement('canvas');
			canvas.width = SCREENSHOT_WIDTH;
			canvas.height = SCREENSHOT_HEIGHT;
			const ctx = canvas.getContext('2d');

			// Cover-crop: scale so the image fully covers the 1280x720 box,
			// then center-crop whichever source dimension overhangs.
			const targetAspect = SCREENSHOT_WIDTH / SCREENSHOT_HEIGHT;
			const srcAspect = img.width / img.height;
			let sx = 0;
			let sy = 0;
			let sw = img.width;
			let sh = img.height;
			if (srcAspect > targetAspect) {
				sw = sh * targetAspect;
				sx = (img.width - sw) / 2;
			} else {
				sh = sw / targetAspect;
				sy = (img.height - sh) / 2;
			}
			ctx.drawImage(img, sx, sy, sw, sh, 0, 0, SCREENSHOT_WIDTH, SCREENSHOT_HEIGHT);

			const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
			const value = document.getElementById('screenshot-value');
			const preview = document.getElementById('screenshot-preview');
			const icon = document.getElementById('screenshot-picker-icon');
			const clearButton = document.getElementById('screenshot-clear-button');
			if (!value || !preview || !clearButton) {
				return;
			}

			value.value = dataUrl.substring(dataUrl.indexOf(',') + 1);
			preview.src = dataUrl;
			preview.style.display = '';
			if (icon) {
				icon.style.display = 'none';
			}
			clearButton.style.display = '';
		};
		img.src = reader.result;
	};
	reader.readAsDataURL(file);
}
window.onScreenshotFileChosen = onScreenshotFileChosen;

function clearScreenshot() {
	const value = document.getElementById('screenshot-value');
	const preview = document.getElementById('screenshot-preview');
	const icon = document.getElementById('screenshot-picker-icon');
	const input = document.getElementById('screenshot-file-input');
	const clearButton = document.getElementById('screenshot-clear-button');
	if (!value || !preview || !input || !clearButton) {
		return;
	}

	value.value = '';
	preview.src = '';
	preview.style.display = 'none';
	if (icon) {
		icon.style.display = '';
	}
	input.value = '';
	clearButton.style.display = 'none';
}
window.clearScreenshot = clearScreenshot;
