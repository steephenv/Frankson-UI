import { apiRequest } from '../api.js';
import { downloadFile, h } from '../utils.js';
import { field } from '../forms.js';
import { act, adminRequest, checkbox, fromZonedInput, mediaField, publishBar, startPage, toast, toZonedInput } from './common.js';

const AUDIO = 'audio/mpeg,audio/mp4,.mp3,.m4a';
const VIDEO = 'video/mp4,video/webm';

/** Builds content.js, which guests see if the API is unreachable on their first visit. */
async function downloadOfflineCopy() {
  const [wedding, events, gallery] = await Promise.all(['/wedding', '/events', '/gallery?limit=100'].map((path) => apiRequest(path)));
  if (!wedding.data.publication.sitePublished) throw new Error('Show the website to guests first, then download the copy.');
  const site = { wedding: wedding.data, events: events.data, gallery: gallery.data };
  downloadFile(new Blob([`/** Generated in the admin area. Shown only when the API cannot be reached on a first visit. */\nexport default ${JSON.stringify(site, null, 2)};\n`], { type: 'text/javascript' }), 'content.js');
  toast('Replace js/content.js in the website files with this download.');
}

startPage('Website', async ({ body, actions }) => {
  actions.append(h('button', { class: 'btn', type: 'button', onclick: act(downloadOfflineCopy) }, 'Download offline copy'));

  function paint({ draft: site, hasDraft }) {
    const { content, publication, music, theme } = site;
    const input = (label, name, value, props = {}, options) => field(label, h('input', { name, value, ...props }), options);
    const area = (label, name, value, max, rows = 3) => h('div', { class: 'wide' }, field(label, h('textarea', { name, maxlength: max, rows }, value)));
    const block = (title, ...fields) => h('fieldset', { class: 'block' }, h('h2', {}, title), h('div', { class: 'grid' }, fields));
    const changed = () => form.dispatchEvent(new Event('input'));

    /** A list whose rows can be added, moved and removed. Each row's inputs share data-row. */
    function rows(items, blank, build, addLabel) {
      const holder = h('div', { class: 'wide' });
      const add = (item) => {
        const row = h('div', { class: 'block', dataset: { row: '' } }, h('div', { class: 'grid' }, build(item)), h('div', { class: 'row' },
          h('button', { class: 'btn', type: 'button', onclick: () => { row.previousElementSibling?.before(row); changed(); } }, 'Move up'),
          h('button', { class: 'btn', type: 'button', onclick: () => { row.nextElementSibling?.after(row); changed(); } }, 'Move down'),
          h('button', { class: 'btn btn--danger', type: 'button', onclick: () => { row.remove(); changed(); } }, 'Remove')));
        holder.append(row);
      };
      items.forEach(add);
      return { holder, button: h('div', { class: 'wide' }, h('button', { class: 'btn', type: 'button', onclick: () => { add(blank); changed(); } }, addLabel)) };
    }
    const readRows = (holder, names) => [...holder.children].map((row) => Object.fromEntries(names.map((n) => [n, row.querySelector(`[name="${n}"]`).value])));

    const chapters = rows(content.story.chapters, {}, (c) => [
      input('Chapter title', 'title', c.title, { maxlength: 120 }), input('When', 'date', c.date, { maxlength: 60 }),
      input('Describe the photograph', 'alt', c.alt, { maxlength: 200 }, { hint: 'Read aloud to guests who cannot see it' }),
      area('Text', 'text', c.text, 1200, 4), mediaField('Photograph', 'image', c.image ?? '')], 'Add a chapter');

    const zones = Intl.supportedValuesOf?.('timeZone') ?? [];
    const form = h('form', {},
      block('The couple',
        input('First name', 'partnerOne', site.couple.partnerOne, { maxlength: 60 }), input('Second name', 'partnerTwo', site.couple.partnerTwo, { maxlength: 60 }),
        input('Wedding date and time', 'weddingDate', toZonedInput(site.weddingDate, site.timezone), { type: 'datetime-local' }, { hint: 'The countdown ends here. Event times are set under Events.' }),
        input('Timezone', 'timezone', site.timezone, { list: 'zones' }), h('datalist', { id: 'zones' }, zones.map((z) => h('option', { value: z })))),
      block('Visibility',
        h('div', { class: 'wide' },
          checkbox('sitePublished', 'Show the website to guests', publication.sitePublished), checkbox('guestbookOpen', 'Accept new letters', publication.guestbookOpen),
          checkbox('sampleContent', 'Show the sample content notice', publication.sampleContent))),
      block('Opening', input('Heading', 'heroOverline', content.hero.overline, { maxlength: 80 }), input('Place', 'heroLocation', content.hero.location, { maxlength: 120 }),
        mediaField('Photograph', 'heroImage', content.hero.image), mediaField('Silent video, played instead of the photograph (optional)', 'heroVideo', content.hero.video, VIDEO)),
      block('Invitation', area('Words', 'invitationText', content.invitation.text, 600), input('Signed', 'invitationSignature', content.invitation.signature, { maxlength: 160 }), mediaField('Photograph', 'invitationImage', content.invitation.image)),
      block('Our story', input('Heading', 'storyHeading', content.story.heading, { maxlength: 120 }), chapters.holder, chapters.button),
      block('Countdown', input('Heading', 'countdownHeading', content.countdown.heading, { maxlength: 160 }), input('Heading after the wedding', 'afterHeading', content.countdown.afterHeading, { maxlength: 160 }),
        area('Message after the wedding', 'afterMessage', content.countdown.afterMessage, 400), mediaField('Photograph', 'countdownImage', content.countdown.image)),
      block('Closing', input('Heading', 'closingHeading', content.closing.heading, { maxlength: 160 }), area('Thank-you message', 'closingMessage', content.closing.message, 800), mediaField('Photograph', 'closingImage', content.closing.image)),
      block('Music and mood', checkbox('musicEnabled', 'Offer background music', music.enabled), input('Track title', 'musicTitle', music.title, { maxlength: 120 }),
        input('Licence or credit', 'musicCredit', music.credit, { maxlength: 200 }, { hint: 'Only use music you have the right to publish' }), mediaField('Audio file', 'musicUrl', music.url, AUDIO),
        input('Accent colour', 'accent', theme.accent, { type: 'color' }), h('div', {}, checkbox('particles', 'Golden dust', theme.particles), checkbox('grain', 'Film grain', theme.grain))));

    function collect() {
      const f = form.elements;
      const v = (name) => f[name].value;
      const on = (name) => f[name].checked;
      const timezone = v('timezone');
      try { Intl.DateTimeFormat('en', { timeZone: timezone }); } catch { throw new Error('Choose a timezone from the list.'); }
      if (!v('weddingDate')) throw new Error('Enter the wedding date and time.');
      return {
        couple: { partnerOne: v('partnerOne'), partnerTwo: v('partnerTwo') },
        weddingDate: fromZonedInput(v('weddingDate'), timezone), timezone,
        theme: { accent: v('accent'), particles: on('particles'), grain: on('grain') },
        content: {
          hero: { overline: v('heroOverline'), location: v('heroLocation'), image: v('heroImage'), video: v('heroVideo') },
          invitation: { text: v('invitationText'), signature: v('invitationSignature'), image: v('invitationImage') },
          story: { heading: v('storyHeading'), chapters: readRows(chapters.holder, ['title', 'date', 'text', 'image', 'alt']) },
          countdown: { heading: v('countdownHeading'), afterHeading: v('afterHeading'), afterMessage: v('afterMessage'), image: v('countdownImage') },
          closing: { heading: v('closingHeading'), message: v('closingMessage'), image: v('closingImage') },
        },
        music: { enabled: on('musicEnabled'), url: v('musicUrl'), title: v('musicTitle'), credit: v('musicCredit') },
        publication: {
          sitePublished: on('sitePublished'), guestbookOpen: on('guestbookOpen'), sampleContent: on('sampleContent'),
        },
      };
    }
    body.replaceChildren(publishBar({ endpoint: '/settings', form, hasDraft, collect, onResult: paint }), form);
  }
  paint((await adminRequest('/settings')).data);
});
