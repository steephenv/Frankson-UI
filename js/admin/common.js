import { apiRequest, setCsrfToken } from '../api.js';
import { $, coupleName, h, mediaUrl, setImage, shrinkPhoto } from '../utils.js';

const PAGES = [
  ['dashboard', 'Dashboard'], ['wishes', 'Letters', 'wishes'],
  ['gallery', 'Photographs', 'gallery'], ['events', 'Events', 'events'], ['settings', 'Website', 'settings'],
];

let toastTimer;
export function toast(message, bad = false) {
  $('.toast')?.remove();
  clearTimeout(toastTimer);
  const node = h('p', { class: `toast ${bad ? 'toast--bad' : ''}`, role: bad ? 'alert' : 'status' }, message);
  document.body.append(node);
  toastTimer = setTimeout(() => node.remove(), bad ? 7000 : 3500);
}

const goToLogin = () => { window.location.replace('login.html'); };

/** Every admin call: an expired session returns to the sign-in page. */
export async function adminRequest(endpoint, options) {
  try {
    return await apiRequest(`/admin${endpoint}`, options);
  } catch (error) {
    if (error.status === 401) goToLogin();
    throw error;
  }
}

/** Runs a button's action, with the button locked and any failure shown. */
export const act = (action) => async (e) => {
  const button = e.currentTarget;
  button.disabled = true;
  try { await action(e); } catch (error) { toast(error.errors?.[0] ? `${error.errors[0].message}` : error.message, true); } finally { button.disabled = false; }
};

/** Confirms the session, draws the sidebar, then hands over to the page. */
export async function startPage(title, build) {
  const main = $('#main');
  const current = document.body.dataset.admin;
  let session;
  try {
    session = (await adminRequest('/session')).data;
  } catch (error) {
    if (error.status !== 401) main.replaceChildren(h('p', { role: 'alert' }, error.message));
    return;
  }
  setCsrfToken(session.csrfToken);
  const { admin } = session;
  const allowed = PAGES.filter(([, , permission]) => !permission || admin.role === 'owner' || admin.permissions.includes(permission));
  const signOut = h('button', { type: 'button', onclick: act(async () => { await adminRequest('/logout', { method: 'POST' }); goToLogin(); }) }, 'Sign out');
  const name = h('p', { class: 'side__name' }, 'Our wedding');
  apiRequest('/wedding').then(({ data }) => { name.textContent = coupleName(data.couple); }).catch(() => {});

  const actions = h('div', { class: 'row' });
  const body = h('div', {}, h('p', { class: 'muted' }, 'Loading'));
  main.replaceWith(h('div', { class: 'shell' },
    h('div', { class: 'side' }, name,
      h('nav', { 'aria-label': 'Admin' }, allowed.map(([page, label]) => h('a', { href: `${page}.html`, 'aria-current': page === current && 'page' }, label))),
      h('div', { class: 'side__end' }, h('a', { href: '../index.html', target: '_blank' }, 'View website'), signOut)),
    h('main', { class: 'page', id: 'main' }, h('header', { class: 'page__head' }, h('h1', {}, title), actions), body)));
  try { await build({ body, actions, admin }); } catch (error) { body.replaceChildren(h('p', { role: 'alert' }, error.message)); }
}

export function openModal(title, ...content) {
  const dialog = h('dialog', { 'aria-label': title }, h('h2', {}, title), ...content);
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

export function confirmAction(title, text, label) {
  return new Promise((resolve) => {
    let answer = false;
    const dialog = openModal(title, h('p', {}, text), h('div', { class: 'row', style: { 'margin-top': '1.25rem' } },
      h('button', { class: 'btn btn--danger', type: 'button', onclick: () => { answer = true; dialog.close(); } }, label),
      h('button', { class: 'btn', type: 'button', onclick: () => dialog.close() }, 'Cancel')));
    dialog.addEventListener('close', () => resolve(answer));
  });
}

export function pager({ page, pages, total }, load) {
  if (pages < 2) return h('p', { class: 'pager muted' }, `${total} in total`);
  return h('div', { class: 'pager' },
    h('button', { class: 'btn', type: 'button', disabled: page <= 1, onclick: () => load(page - 1) }, 'Previous'),
    `Page ${page} of ${pages}`,
    h('button', { class: 'btn', type: 'button', disabled: page >= pages, onclick: () => load(page + 1) }, 'Next'));
}

export function openPreview() {
  const frame = h('iframe', { src: '../index.html?preview=1', title: 'Website preview' });
  const dialog = h('dialog', { class: 'preview', 'aria-label': 'Preview' },
    h('div', { class: 'preview__bar' },
      h('button', { class: 'btn', type: 'button', onclick: () => frame.classList.remove('is-phone') }, 'Computer'),
      h('button', { class: 'btn', type: 'button', onclick: () => frame.classList.add('is-phone') }, 'Phone'),
      h('button', { class: 'btn', type: 'button', onclick: () => dialog.close() }, 'Close preview')),
    frame);
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}

export async function upload(endpoint, file) {
  const { file: ready, ...size } = await shrinkPhoto(file);
  const body = new FormData();
  Object.entries(size).forEach(([key, value]) => body.append(key, value));
  body.append('file', ready); // after the text fields, so the server has read them first
  return (await adminRequest(endpoint, { method: 'POST', body, timeout: 300_000 })).data;
}

/** A photo, video or audio picker. Its value lives in a hidden input so forms read it like any field. */
export function mediaField(label, name, value, accept = 'image/jpeg,image/png,image/webp') {
  const input = h('input', { type: 'hidden', name, value });
  const isImage = accept.startsWith('image');
  const thumb = isImage ? h('img', { alt: '' }) : h('span', { class: 'muted' });
  const paint = () => {
    if (isImage) setImage(thumb, input.value, { sizes: '128px' });
    else { thumb.textContent = input.value ? decodeURIComponent(input.value.split('/').pop()) : 'None'; if (input.value) thumb.title = mediaUrl(input.value); }
    clear.hidden = !input.value;
  };
  const change = (url) => { input.value = url; paint(); input.dispatchEvent(new Event('input', { bubbles: true })); };
  const button = h('span', { class: 'btn' }, 'Choose a file');
  const picker = h('input', {
    type: 'file', accept, 'aria-label': `${label}: choose a file`,
    onchange: async () => {
      if (!picker.files[0]) return;
      button.textContent = 'Uploading';
      try { change((await upload('/media', picker.files[0])).url); } catch (error) { toast(error.message, true); }
      button.textContent = 'Choose a file';
      picker.value = '';
    },
  });
  const clear = h('button', { class: 'btn', type: 'button', onclick: () => change('') }, 'Clear');
  paint();
  return h('div', { class: 'wide' }, h('p', { style: { 'font-weight': 500 } }, label),
    h('div', { class: 'media' }, thumb, input, h('label', {}, picker, button), clear));
}

export const checkbox = (name, label, checked) => h('label', { class: 'check' }, h('input', { type: 'checkbox', name, checked }), label);

// ---- times are edited in the wedding's timezone, whatever timezone the admin is in
export function toZonedInput(date, timeZone) {
  if (!date) return '';
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  }).formatToParts(new Date(date)).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}
export function fromZonedInput(value, timeZone) {
  if (!value) return null;
  const wanted = Date.parse(`${value}:00Z`);
  let moment = wanted;
  // Twice, because the offset at the first guess can differ across a daylight saving change.
  for (let i = 0; i < 2; i += 1) moment += wanted - Date.parse(`${toZonedInput(moment, timeZone)}:00Z`);
  return new Date(moment).toISOString();
}

/**
 * The bar above an editable form. Edits are saved as a private draft, previewed, then published.
 * collect() returns the changes, and onResult receives the server's answer after each step.
 */
export function publishBar({ endpoint, form, hasDraft, collect, onResult }) {
  let dirty = false;
  const text = h('p', { role: 'status' });
  const call = (body) => adminRequest(endpoint, { method: 'PATCH', body });
  const saveDraft = async () => { await call({ action: 'save', changes: collect() }); dirty = false; hasDraft = true; paint(); };
  const save = h('button', { class: 'btn', type: 'button', onclick: act(async () => { await saveDraft(); toast('Draft saved. Guests cannot see it yet.'); }) }, 'Save draft');
  const preview = h('button', { class: 'btn', type: 'button', onclick: act(async () => { if (dirty) await saveDraft(); openPreview(); }) }, 'Preview');
  const publish = h('button', { class: 'btn btn--main', type: 'button', onclick: act(async () => {
    const { data } = await call({ action: 'publish', ...(dirty && { changes: collect() }) });
    dirty = false; hasDraft = false; toast('Published'); paint(); onResult(data);
  }) }, 'Publish');
  const discard = h('button', { class: 'btn btn--danger', type: 'button', onclick: act(async () => {
    if (!await confirmAction('Discard changes?', 'The form will go back to what guests see now.', 'Discard')) return;
    const { data } = await call({ action: 'discard' });
    dirty = false; onResult(data);
  }) }, 'Discard');
  function paint() {
    text.textContent = dirty ? 'You have unsaved changes.' : hasDraft ? 'Draft saved. Guests cannot see it until you publish.' : 'Everything here is live.';
    discard.hidden = !dirty && !hasDraft;
  }
  form.addEventListener('input', () => { dirty = true; paint(); });
  form.addEventListener('submit', (e) => e.preventDefault());
  window.addEventListener('beforeunload', (e) => { if (dirty && form.isConnected) e.preventDefault(); });
  paint();
  // act() re-enables the button it ran from, so visibility rather than disabled state is used above.
  return h('div', { class: 'publish' }, text, discard, save, preview, publish);
}
