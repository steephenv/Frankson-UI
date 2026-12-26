import { formatDate, h } from '../utils.js';
import { adminRequest, openPreview, startPage } from './common.js';

startPage('Dashboard', async ({ body, actions, admin }) => {
  const { data } = await adminRequest('/dashboard');
  const { wishes, unpublished } = data;
  actions.append(h('button', { class: 'btn', type: 'button', onclick: openPreview }, 'Preview website'));
  const days = Math.ceil((new Date(data.weddingDate) - Date.now()) / 86_400_000);
  const waiting = [
    unpublished.settings && ['settings.html', 'website changes'],
    unpublished.events > 0 && ['events.html', 'event changes'],
    unpublished.photos > 0 && ['gallery.html', `${unpublished.photos} hidden ${unpublished.photos === 1 ? 'photograph' : 'photographs'}`],
  ].filter(Boolean);
  const stat = (value, label) => h('div', {}, h('strong', {}, value), label);

  body.replaceChildren(
    !data.sitePublished && h('p', { class: 'callout' }, 'The website is hidden. Guests see only your names.') || '',
    data.sampleContent ? h('p', { class: 'callout' }, 'The website still says it shows sample content. Replace the details under ', h('a', { href: 'settings.html' }, 'Website'), ' and ', h('a', { href: 'events.html' }, 'Events'), ', then turn the notice off.') : '',
    waiting.length ? h('p', { class: 'callout' }, 'Not published yet: ', waiting.flatMap(([href, label], i) => [i ? ', ' : '', h('a', { href }, label)])) : '',
    h('div', { class: 'stats' },
      stat(Math.max(0, days), days > 0 ? `days until ${formatDate(data.weddingDate, data.timezone)}` : 'days to go'),
      stat(wishes.pending, 'letters to read'), stat(wishes.approved, 'letters on the website'), stat(data.photos, 'photographs and films')),
    h('div', { class: 'columns' },
      h('section', {}, h('h2', {}, 'Letters waiting for you'), h('ul', { class: 'list' },
        data.recentWishes.map((w) => h('li', {}, h('strong', {}, w.name), `, ${w.relationship}`, h('p', { class: 'muted' }, w.message.length > 140 ? `${w.message.slice(0, 140)}…` : w.message))),
        !data.recentWishes.length && h('li', { class: 'muted' }, 'None right now.')),
      (admin.role === 'owner' || admin.permissions.includes('wishes')) && h('a', { class: 'btn', href: 'wishes.html' }, 'Read letters'))));
});
