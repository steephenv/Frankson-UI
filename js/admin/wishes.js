import { formatDate, h, mediaUrl, picture } from '../utils.js';
import { act, adminRequest, confirmAction, pager, startPage, toast } from './common.js';

const LABEL = { pending: 'Waiting', approved: 'On the website', rejected: 'Rejected' };

startPage('Letters', async ({ body, actions }) => {
  let page = 1;
  const status = h('select', { 'aria-label': 'Show', onchange: () => load(1) },
    h('option', { value: 'pending' }, 'Waiting for you'), h('option', { value: 'approved' }, 'On the website'),
    h('option', { value: 'rejected' }, 'Rejected'), h('option', { value: 'all' }, 'All letters'));
  actions.append(h('div', { class: 'toolbar' }, status));

  async function load(next = page) {
    page = next;
    const { data, meta } = await adminRequest(`/wishes?limit=20&page=${page}&status=${status.value}`);
    if (!data.length && page > 1) { await load(page - 1); return; }
    const change = (wish, changes, message) => act(async () => {
      await adminRequest(`/wishes/${wish.id}`, { method: 'PATCH', body: changes });
      toast(message);
      await load();
    });
    const button = (label, onclick, kind = '') => h('button', { class: `btn ${kind}`, type: 'button', onclick }, label);
    body.replaceChildren(...data.map((wish) => h('article', { class: 'wish' },
      h('div', {},
        h('strong', {}, wish.name), `, ${wish.relationship} `, h('span', { class: 'tag' }, LABEL[wish.status]), wish.featured && [' ', h('span', { class: 'tag tag--yes' }, 'Featured')],
        h('p', { class: 'wish__text' }, wish.message),
        h('div', { class: 'row' },
          wish.status !== 'approved' && button('Approve', change(wish, { status: 'approved' }, 'Now on the website'), 'btn--main'),
          wish.status === 'approved' && button(wish.featured ? 'Stop featuring' : 'Feature', change(wish, { featured: !wish.featured }, 'Saved')),
          wish.status !== 'rejected' && button(wish.status === 'approved' ? 'Take down' : 'Reject', change(wish, { status: 'rejected' }, 'Not shown on the website')),
          button('Delete', act(async () => {
            if (!await confirmAction('Delete this letter?', `The letter from ${wish.name} will be gone for good.`, 'Delete')) return;
            await adminRequest(`/wishes/${wish.id}`, { method: 'DELETE' });
            await load();
          }), 'btn--danger'),
          h('span', { class: 'muted' }, formatDate(wish.createdAt)))),
      wish.photoUrl && h('a', { href: mediaUrl(wish.photoUrl), target: '_blank', rel: 'noopener' }, picture(wish.photoUrl, { alt: `Photograph from ${wish.name}`, sizes: '128px' })))),
    data.length ? pager(meta, load) : h('p', { class: 'muted' }, status.value === 'pending' ? 'No letters waiting.' : 'Nothing here yet.'));
  }
  await load();
});
