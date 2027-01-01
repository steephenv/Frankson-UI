import { formatDate, h } from '../utils.js';
import { act, adminRequest, confirmAction, pager, startPage, toast } from './common.js';

const LABEL = { pending: 'Not shown', approved: 'On the website', rejected: 'Taken down' };

startPage('Letters', async ({ body, actions }) => {
  let page = 1;
  const status = h('select', { 'aria-label': 'Show', onchange: () => load(1) },
    h('option', { value: 'approved' }, 'On the website'), h('option', { value: 'rejected' }, 'Taken down'), h('option', { value: 'all' }, 'All letters'));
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
          wish.status !== 'approved' && button('Show on website', change(wish, { status: 'approved' }, 'Now on the website'), 'btn--main'),
          wish.status === 'approved' && button(wish.featured ? 'Stop featuring' : 'Feature', change(wish, { featured: !wish.featured }, 'Saved')),
          wish.status !== 'rejected' && button('Take down', change(wish, { status: 'rejected' }, 'Not shown on the website')),
          button('Delete', act(async () => {
            if (!await confirmAction('Delete this letter?', `The letter from ${wish.name} will be gone for good.`, 'Delete')) return;
            await adminRequest(`/wishes/${wish.id}`, { method: 'DELETE' });
            await load();
          }), 'btn--danger'),
          h('span', { class: 'muted' }, formatDate(wish.createdAt)))))),
    data.length ? pager(meta, load) : h('p', { class: 'muted' }, 'Nothing here yet.'));
  }
  await load();
});
