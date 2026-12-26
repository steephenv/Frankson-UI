/** Creates an element. Strings become text nodes, so guest input can never turn into markup. */
export function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else if (key === 'style') Object.entries(value).forEach(([k, v]) => node.style.setProperty(k, v));
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false && c !== ''));
  return node;
}

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
export const get = (object, path) => path.split('.').reduce((value, key) => value?.[key], object);
export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const ICONS = {
  close: 'M6 6l12 12M18 6L6 18',
  prev: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  play: 'M8 5.5v13l10.5-6.5z',
  pause: 'M9 6v12M15 6v12',
  sound: 'M4 10v4h3l5 4V6L7 10zM15.5 9.5a4 4 0 010 5M18 7a7.5 7.5 0 010 10',
  muted: 'M4 10v4h3l5 4V6L7 10zM16 10l4 4M20 10l-4 4',
  up: 'M6 14l6-6 6 6',
  down: 'M6 10l6 6 6-6',
};
export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', ICONS[name]);
  svg.append(path);
  return svg;
}

// ---- media
const siteRoot = new URL('../', import.meta.url);
const LOCAL_IMAGE = /^(assets\/images\/.+?)\.webp$/;
const CLOUDINARY = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/(?:image|video)\/upload\/)(.+)$/;

/** Files shipped with the site are stored as assets/..., so pages in /admin resolve them too. */
export function mediaUrl(url) {
  if (url?.startsWith('assets/')) return new URL(url, siteRoot).href;
  if (url?.startsWith('media/')) return `${window.APP_CONFIG.API_BASE_URL}/${url}`; // kept by the backend
  return url ?? '';
}

function sized(url, width) {
  const local = url.match(LOCAL_IMAGE);
  if (local) return mediaUrl(width > 1200 ? url : `${local[1]}-${width > 640 ? 1200 : 640}.webp`);
  const cloud = url.match(CLOUDINARY);
  if (cloud) return `${cloud[1]}f_auto,q_auto,c_limit,w_${width}/${cloud[2]}`;
  return mediaUrl(url);
}

export function setImage(img, url, { sizes = '100vw', alt } = {}) {
  if (alt !== undefined) img.alt = alt;
  img.classList.toggle('is-empty', !url);
  if (!url) { img.removeAttribute('src'); img.removeAttribute('srcset'); return img; }
  img.addEventListener('error', () => img.classList.add('is-empty'), { once: true });
  if (LOCAL_IMAGE.test(url) || CLOUDINARY.test(url)) {
    img.sizes = sizes;
    img.srcset = [640, 1200, 2000].map((w) => `${sized(url, w)} ${w}w`).join(', ');
  }
  img.src = sized(url, 1200);
  return img;
}

export function picture(url, { alt = '', sizes, width, height, eager = false, ...props } = {}) {
  const img = h('img', { decoding: 'async', loading: eager ? 'eager' : 'lazy', width, height, ...props });
  return setImage(img, url, { sizes, alt });
}

/** Cloudinary can derive a still from any video; other videos need their own poster. */
export function posterFor(item) {
  if (item.posterUrl) return item.posterUrl;
  return CLOUDINARY.test(item.url) ? item.url.replace(/\.\w+$/, '.jpg') : '';
}

/**
 * Makes a photograph web-sized before it is uploaded. Redrawing it also drops the camera's
 * hidden details, such as where it was taken. Files the browser cannot read are sent unchanged.
 */
export async function shrinkPhoto(file, longest = 2000) {
  if (!file.type.startsWith('image/')) return { file };
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, longest / Math.max(bitmap.width, bitmap.height));
    const canvas = h('canvas', { width: Math.max(1, Math.round(bitmap.width * scale)), height: Math.max(1, Math.round(bitmap.height * scale)) });
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff'; // JPEG has no transparency
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/jpeg', 0.84); });
    if (!blob) return { file };
    return { file: new File([blob], 'photo.jpg', { type: 'image/jpeg' }), width: canvas.width, height: canvas.height };
  } catch {
    return { file };
  }
}

// ---- dates, always shown in the wedding's own timezone
export function formatDate(date, timeZone, options = { day: 'numeric', month: 'long', year: 'numeric' }) {
  return new Intl.DateTimeFormat('en-GB', { timeZone, ...options }).format(new Date(date));
}
export const formatTime = (date, timeZone) =>
  new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', minute: '2-digit' }).format(new Date(date)).toLowerCase();

export const coupleName = ({ partnerOne, partnerTwo }) => `${partnerOne} & ${partnerTwo}`;
export const monogram = ({ partnerOne, partnerTwo }) => `${[...partnerOne][0]}${[...partnerTwo][0]}`;

export function downloadFile(blob, filename) {
  const url = URL.createObjectURL(blob);
  h('a', { href: url, download: filename }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
