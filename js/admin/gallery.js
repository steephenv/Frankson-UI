import { h, picture, posterFor } from '../utils.js';
import { field, onSubmit } from '../forms.js';
import { act, adminRequest, checkbox, confirmAction, mediaField, openModal, openPreview, startPage, toast, upload } from './common.js';

const measure = async (file) => {
  if (!file.type.startsWith('image/')) return {};
  try { const { width, height } = await createImageBitmap(file); return { width, height }; } catch { return {}; }
};

startPage('Photographs', async ({ body, actions }) => {
  let items = [];
  const list = h('ul', { class: 'photos' });
  const progress = h('p', { role: 'status' });
  const picker = h('input', { type: 'file', multiple: true, accept: 'image/jpeg,image/png,image/webp,video/mp4,video/webm', 'aria-label': 'Add photographs or video', onchange: async () => {
    const files = [...picker.files];
    const failed = [];
    for (const [i, file] of files.entries()) {
      progress.textContent = `Uploading ${i + 1} of ${files.length}`;
      try { await upload('/gallery', file, await measure(file)); } catch (error) { failed.push(`${file.name}: ${error.message}`); }
    }
    picker.value = '';
    progress.textContent = failed.join(' ');
    await load();
    if (files.length > failed.length) toast('Added, but hidden. Publish each one when you are ready.');
  } });
  actions.append(h('button', { class: 'btn', type: 'button', onclick: openPreview }, 'Preview'), h('span', { class: 'media', style: { margin: 0 } }, h('label', {}, picker, h('span', { class: 'btn btn--main' }, 'Add photographs or video'))));
  body.replaceChildren(h('p', { class: 'muted', style: { 'margin-bottom': '1rem' } }, 'Drag to reorder, or use the arrows. The first featured photograph opens the gallery; the first video is shown as your film.'), progress, list);

  const patch = (item, changes) => adminRequest(`/gallery/${item.id}`, { method: 'PATCH', body: changes });
  async function move(from, to) {
    if (to < 0 || to >= items.length || from === to) return;
    items.splice(to, 0, ...items.splice(from, 1));
    paint();
    try { await adminRequest('/gallery/order', { method: 'PATCH', body: { ids: items.map((i) => i.id) } }); } catch (error) { toast(error.message, true); await load(); }
  }
  function edit(item) {
    const form = h('form', {},
      field('Caption', h('input', { name: 'caption', value: item.caption, maxlength: 200 }), { optional: true }),
      field('Category', h('input', { name: 'category', value: item.category, maxlength: 40, list: 'categories' })),
      h('datalist', { id: 'categories' }, [...new Set(items.map((i) => i.category))].map((c) => h('option', { value: c }))),
      item.mediaType === 'video' ? mediaField('Still shown before it plays', 'posterUrl', item.posterUrl) : checkbox('featured', 'Featured', item.featured),
      h('p', { class: 'form-status', role: 'alert' }), h('button', { class: 'btn btn--main', type: 'submit' }, 'Save'));
    const dialog = openModal('Edit details', form);
    onSubmit(form, { busy: 'Saving', async submit() {
      const f = form.elements;
      await patch(item, { caption: f.caption.value, category: f.category.value, ...(f.posterUrl ? { posterUrl: f.posterUrl.value } : { featured: f.featured.checked }) });
      dialog.close();
      await load();
    } });
  }

  let dragged = null;
  const clearTarget = () => list.querySelectorAll('.is-target, .is-dragging').forEach((n) => n.classList.remove('is-target', 'is-dragging'));
  function paint() {
    list.replaceChildren(...items.map((item, i) => {
      const still = item.mediaType === 'video' ? posterFor(item) : item.url;
      const card = h('li', {
        draggable: 'true',
        ondragstart: () => { dragged = i; card.classList.add('is-dragging'); },
        ondragover: (e) => { e.preventDefault(); card.classList.add('is-target'); },
        ondragleave: () => card.classList.remove('is-target'),
        ondrop: (e) => { e.preventDefault(); clearTarget(); if (dragged !== null) move(dragged, i); },
        ondragend: () => { dragged = null; clearTarget(); },
      }, picture(still, { alt: item.caption || item.category, sizes: '260px' }),
      h('div', { class: 'photos__body' },
        h('div', {}, h('strong', {}, item.caption || 'No caption'), h('div', { class: 'muted' }, item.category)),
        h('div', { class: 'row' }, h('span', { class: `tag ${item.published ? 'tag--yes' : ''}` }, item.published ? 'Live' : 'Hidden'), item.featured && h('span', { class: 'tag' }, 'Featured'), item.mediaType === 'video' && h('span', { class: 'tag' }, 'Video')),
        h('div', { class: 'row' },
          h('button', { class: 'btn', type: 'button', disabled: i === 0, 'aria-label': 'Move earlier', onclick: () => move(i, i - 1) }, '←'),
          h('button', { class: 'btn', type: 'button', disabled: i === items.length - 1, 'aria-label': 'Move later', onclick: () => move(i, i + 1) }, '→'),
          h('button', { class: 'btn', type: 'button', onclick: () => edit(item) }, 'Edit'),
          h('button', { class: `btn ${item.published ? '' : 'btn--main'}`, type: 'button', onclick: act(async () => { await patch(item, { published: !item.published }); await load(); }) }, item.published ? 'Hide' : 'Publish'),
          h('button', { class: 'btn btn--danger', type: 'button', onclick: act(async () => {
            if (!await confirmAction('Delete this?', 'It will be removed from the website and from storage.', 'Delete')) return;
            await adminRequest(`/gallery/${item.id}`, { method: 'DELETE' });
            await load();
          }) }, 'Delete'))));
      return card;
    }));
    if (!items.length) list.append(h('li', { class: 'muted', style: { padding: '1rem' } }, 'Add your first photograph.'));
  }
  async function load() { items = (await adminRequest('/gallery')).data; paint(); }
  await load();
});
