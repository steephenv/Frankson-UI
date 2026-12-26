import { apiRequest } from './api.js';
import { $, coupleName, h, icon, monogram, picture } from './utils.js';
import { animate, canAnimate, gsap, openDialog, openEnvelope, refreshScroll, sealEnvelope } from './animations.js';
import { field, onSubmit } from './forms.js';

export function envelope(initials, { from, blank = false } = {}) {
  return h('div', { class: 'envelope', 'aria-hidden': 'true' },
    h('div', { class: 'envelope__back' }),
    h('div', { class: 'envelope__card' }),
    h('div', { class: 'envelope__pocket' }),
    h('div', { class: 'envelope__flap' }),
    h('span', { class: 'seal' }, h('span', {}, initials)),
    !blank && h('span', { class: 'posted__from' }, from));
}

function letter(wish, couple) {
  return h('article', { class: 'paper letter' },
    h('p', { class: 'letter__greeting' }, `Dear ${coupleName(couple)},`),
    h('p', { class: 'letter__body' }, wish.message),
    wish.photoUrl && h('figure', { class: 'letter__photo' }, picture(wish.photoUrl, { alt: `Photograph from ${wish.name}`, sizes: '260px' })),
    h('p', { class: 'letter__name' }, wish.name),
    h('p', { class: 'letter__relationship' }, wish.relationship));
}

let dialog;
function openLetter(source, wish, couple) {
  if (!dialog) {
    dialog = h('dialog', { class: 'letter-dialog', onclick: (e) => { if (e.target === dialog) dialog.close(); } });
    document.body.append(dialog);
  }
  const page = letter(wish, couple);
  dialog.setAttribute('aria-label', `Letter from ${wish.name}`);
  dialog.replaceChildren(
    h('button', { class: 'letter-dialog__close', type: 'button', 'aria-label': 'Close letter', onclick: () => dialog.close() }, icon('close')),
    h('div', { class: 'letter-dialog__scroll', 'data-lenis-prevent': true }, page),
  );
  if (!canAnimate) { openDialog(dialog); return; }

  const paper = $('.envelope', source);
  if (paper.dataset.busy) return;
  paper.dataset.busy = '1';
  const from = $('.posted__from', paper);
  const opening = openEnvelope(paper).to(from, { autoAlpha: 0, duration: 0.3 }, 0).timeScale(1.5);
  opening.eventCallback('onComplete', () => {
    openDialog(dialog);
    gsap.from(dialog, { y: 120, scale: 0.72, rotateX: -35, autoAlpha: 0, transformPerspective: 1200, duration: 1.1, clearProps: 'all' });
    dialog.addEventListener('close', () => {
      opening.timeScale(2).reverse();
      delete paper.dataset.busy;
    }, { once: true });
  });
}

/** Up to three sealed letters on the home page, featured ones first. */
export async function mountPost(holder, couple) {
  holder.replaceChildren();
  let wishes;
  try {
    wishes = (await apiRequest('/wishes?limit=3')).data;
  } catch {
    holder.append(h('p', { class: 'letters__note' }, 'The letters could not be loaded just now. Please try again in a moment.'));
    return;
  }
  holder.append(...wishes.map((wish) => {
    const button = h('button', {
      class: 'posted', type: 'button', 'aria-label': `Open the letter from ${wish.name}, ${wish.relationship}`,
      onclick: () => openLetter(button, wish, couple),
    }, envelope(monogram(couple), { from: `From ${wish.name}` }));
    return button;
  }));
  if (canAnimate) gsap.from(holder.children, { y: 140, autoAlpha: 0, rotate: 14, stagger: 0.14, duration: 1.7, clearProps: 'all', scrollTrigger: { trigger: holder, start: 'top 80%', once: true } });
  refreshScroll();
}

/** Every approved letter, a page at a time. */
export function mountLetterWall(wall, pager, couple) {
  const load = async (page, { focus = false } = {}) => {
    let result;
    try {
      result = await apiRequest(`/wishes?limit=9&page=${page}`);
    } catch (error) {
      wall.replaceChildren(h('p', { class: 'letters__note' }, error.message, ' ', h('button', { class: 'link link--light', type: 'button', onclick: () => load(page) }, 'Try again')));
      return;
    }
    const { data, meta } = result;
    wall.replaceChildren(...(data.length
      ? data.map((wish) => letter(wish, couple))
      : [h('p', { class: 'letters__note' }, 'No letters yet. Yours could be the first.')]));
    pager.replaceChildren(...(meta.pages > 1 ? [
      h('button', { class: 'link', type: 'button', disabled: meta.page <= 1, onclick: () => load(meta.page - 1, { focus: true }) }, 'Newer letters'),
      h('span', {}, `Page ${meta.page} of ${meta.pages}`),
      h('button', { class: 'link', type: 'button', disabled: meta.page >= meta.pages, onclick: () => load(meta.page + 1, { focus: true }) }, 'Older letters'),
    ] : []));
    if (canAnimate && data.length) gsap.from(wall.children, { y: 50, autoAlpha: 0, stagger: 0.07, duration: 1.1, clearProps: 'all' });
    if (focus) { wall.tabIndex = -1; wall.focus({ preventScroll: true }); wall.scrollIntoView({ block: 'start' }); }
    refreshScroll();
  };
  load(1);
}

const MAX_PHOTO = 8 * 1024 * 1024;

export function mountLetterForm(holder, { couple, features, publication }, { preview = false } = {}) {
  if (!publication.guestbookOpen) {
    holder.replaceChildren(h('p', { class: 'letters__note' }, 'The guestbook is now closed. Thank you for every word.'));
    return;
  }
  const names = coupleName(couple);
  const message = h('textarea', { name: 'message', maxlength: 1000, required: true });
  const messageField = field('Your message', message);
  messageField.firstChild.className = 'visually-hidden';

  const photo = h('input', { type: 'file', name: 'photo', id: 'letter-photo', accept: 'image/jpeg,image/png,image/webp' });
  const thumb = h('img', { alt: 'Your chosen photograph', hidden: true });
  const photoLabel = h('label', { class: 'link', for: 'letter-photo' }, 'Add a photograph');
  const remove = h('button', { class: 'link', type: 'button', hidden: true, onclick: () => { photo.value = ''; photo.dispatchEvent(new Event('change')); } }, 'Remove');
  const status = h('p', { class: 'form-status', role: 'alert' });
  photo.addEventListener('change', () => {
    let file = photo.files[0];
    status.textContent = '';
    if (file && file.size > MAX_PHOTO) {
      status.textContent = 'Please choose a photograph smaller than 8 MB.';
      photo.value = '';
      file = null;
    }
    URL.revokeObjectURL(thumb.src);
    if (file) thumb.src = URL.createObjectURL(file); else thumb.removeAttribute('src');
    thumb.hidden = !file;
    remove.hidden = !file;
    photoLabel.textContent = file ? 'Change photograph' : 'Add a photograph';
  });

  const form = h('form', { class: 'paper write__paper' },
    h('p', { class: 'write__greeting' }, `Dear ${names},`),
    messageField,
    h('div', { class: 'write__row' },
      field('Your name', h('input', { name: 'name', maxlength: 80, autocomplete: 'name', required: true })),
      field('How you know us', h('input', { name: 'relationship', maxlength: 80, required: true }))),
    h('div', { class: 'trap', 'aria-hidden': 'true' }, h('label', {}, 'Website', h('input', { name: 'website', tabindex: -1, autocomplete: 'off' }))),
    features?.photoUploads && h('div', { class: 'write__photo' }, photo, photoLabel, thumb, remove),
    status,
    h('button', { class: 'button', type: 'submit' }, 'Seal and send'));

  onSubmit(form, {
    busy: 'Sending your letter',
    async submit() {
      if (preview) throw new Error('This is a preview, so letters cannot be sent from here.');
      const body = new FormData(form);
      if (!photo.files[0]) body.delete('photo');
      const { message: confirmation } = await apiRequest('/wishes', { method: 'POST', body });
      const sent = envelope(monogram(couple), { blank: true });
      const heading = h('h3', { tabindex: '-1' }, 'Sealed with love');
      const height = form.offsetHeight;
      const panel = h('div', { class: 'write__sent' }, sent, heading, h('p', {}, confirmation),
        h('button', { class: 'link link--light', type: 'button', onclick: () => mountLetterForm(holder, { couple, features, publication }) }, 'Write another letter'));
      if (canAnimate) await gsap.to(form, { scaleY: 0.12, scaleX: 0.5, autoAlpha: 0, duration: 0.7, ease: 'power3.in' });
      holder.firstChild.replaceChildren(panel);
      heading.focus({ preventScroll: true });
      if (canAnimate) { gsap.from(panel, { height, duration: 0.9 }); sealEnvelope(sent); }
      if (panel.getBoundingClientRect().top < 0) panel.scrollIntoView({ block: 'center' });
      refreshScroll();
    },
  });
  holder.replaceChildren(h('div', { class: 'write' }, form));
  animate(holder);
}
