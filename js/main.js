import { isPreview, loadSite } from './site-data.js';
import { $, $$, coupleName, formatDate, formatTime, get, h, mediaUrl, monogram, picture, setImage } from './utils.js';
import {
  animate, buildScrollEffects, drawThread, goldenDust, heroEntrance, heroScroll, openDialog, scrollToTarget, startSmoothScroll, tieKnot,
} from './animations.js';
import { calendarMenu } from './calendar.js';
import { mountCountdown } from './countdown.js';
import { mountGallery } from './gallery.js';
import { directionsUrl, mountVenues } from './maps.js';
import { mountLetterForm, mountLetterWall, mountPost } from './guestbook.js';
import { createMusicPlayer } from './music-player.js';
import { runIntro } from './intro.js';

const root = document.documentElement;
const { page } = root.dataset;
let player = null;

/** Fills elements marked with data-text, data-date, data-image, data-couple and data-monogram. */
function fillShared(wedding) {
  const names = coupleName(wedding.couple);
  $$('[data-text]').forEach((node) => { node.textContent = get(wedding, node.dataset.text) ?? ''; });
  $$('[data-date]').forEach((node) => { node.textContent = formatDate(get(wedding, node.dataset.date), wedding.timezone); });
  $$('[data-image]').forEach((node) => setImage(node, get(wedding, node.dataset.image), { sizes: node.dataset.sizes }));
  $$('[data-couple]').forEach((node) => { node.textContent = names; });
  $$('[data-monogram]').forEach((node) => { node.textContent = monogram(wedding.couple); });
  $$('[data-sample]').forEach((node) => { node.hidden = !wedding.publication.sampleContent; });
  root.style.setProperty('--accent', wedding.theme.accent);
  root.classList.toggle('has-grain', wedding.theme.grain);
  document.title = { home: `${names}, ${formatDate(wedding.weddingDate, wedding.timezone)}`, guestbook: `Letters of love for ${names}` }[page];
}

function renderHero({ couple, content }) {
  const longest = Math.max([...couple.partnerOne].length, [...couple.partnerTwo].length + 2.5);
  $('.hero__names').style.setProperty('--name-length', Math.max(longest, 6));
  const media = $('[data-hero-media]');
  $('video', media)?.remove();
  if (!content.hero.video) return;
  // Autoplaying picture is allowed because it has no sound. The photograph shows until it is ready.
  const video = h('video', { autoplay: true, loop: true, playsinline: true, muted: true, 'aria-hidden': 'true', src: mediaUrl(content.hero.video) });
  video.muted = true;
  video.addEventListener('playing', () => media.prepend(video), { once: true });
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) video.play().catch(() => {});
}

function renderChapters({ content }) {
  $('#story').hidden = content.story.chapters.length === 0;
  $('#chapters').replaceChildren(...content.story.chapters.map((chapter, i) => h('li', { class: 'chapter' },
    h('figure', { class: 'story__photo', dataset: { reveal: i % 2 ? 'clip-left' : 'clip-right' } },
      picture(chapter.image, { alt: chapter.alt, sizes: '(min-width: 860px) 58vw, 90vw', 'data-parallax': true })),
    h('span', { class: 'chapter__knot', 'aria-hidden': 'true' }),
    h('div', { class: 'chapter__text' },
      h('p', { class: 'chapter__date script', dataset: { reveal: 'rise' } }, chapter.date),
      h('h3', { class: 'chapter__title', dataset: { reveal: 'lines' } }, chapter.title),
      h('p', { dataset: { reveal: 'rise' } }, chapter.text)))));
}

function renderEvents({ events, wedding }) {
  const { timezone, couple } = wedding;
  const part = (date, options) => formatDate(date, timezone, options);
  $('#celebrations').hidden = events.length === 0;
  $('#events').replaceChildren(...events.map((event, i) => h('article', { class: 'event', id: event.type },
    h('figure', { class: 'event__photo', dataset: { reveal: i % 2 ? 'clip-left' : 'clip-right' } },
      picture(event.coverImage, { alt: event.venueName, sizes: '(min-width: 860px) 50vw, 90vw', 'data-parallax': true })),
    h('div', { class: 'event__body' },
      h('h3', { class: 'event__title', dataset: { reveal: 'lines' } }, event.title),
      h('div', { class: 'event__columns', dataset: { reveal: 'rise' } },
        h('p', { class: 'event__day numerals', 'aria-hidden': 'true' }, part(event.startsAt, { day: 'numeric' })),
        h('p', { class: 'event__when' },
          h('span', { class: 'visually-hidden' }, part(event.startsAt, { day: 'numeric' })), ' ',
          part(event.startsAt, { month: 'long', year: 'numeric' }), h('br'),
          part(event.startsAt, { weekday: 'long' }), h('br'),
          `${formatTime(event.startsAt, timezone)} to ${formatTime(event.endsAt, timezone)}`),
        h('div', { class: 'event__where' },
          h('p', { class: 'event__venue' }, event.venueName),
          h('address', {}, event.address),
          h('p', { class: 'event__description' }, event.description)),
        h('div', { class: 'event__actions' },
          h('a', { class: 'button', href: directionsUrl(event), target: '_blank', rel: 'noopener' }, 'Directions'),
          calendarMenu(event, coupleName(couple))))))));
}

let musicUrl = '';
function setUpMusic({ music }) {
  const url = music.enabled ? music.url : '';
  if (url === musicUrl) return;
  musicUrl = url;
  player?.remove();
  player = url ? createMusicPlayer(music) : null;
  const button = $('#intro-music');
  if (button) button.hidden = !player;
}

function showVeil({ couple }) {
  root.classList.remove('intro-pending');
  document.body.replaceChildren(h('main', { class: 'veil', id: 'main' }, h('h1', {}, coupleName(couple)), h('p', {}, 'Our invitation is on its way')));
}

function render(site) {
  const { wedding, events, gallery } = site;
  if (!wedding.publication.sitePublished && !isPreview) { showVeil(wedding); return; }
  const options = { preview: isPreview };
  fillShared(wedding);
  setUpMusic(wedding);
  const showLetters = () => {
    if ($('#letters-post')) mountPost($('#letters-post'), wedding.couple);
    if ($('#letter-wall')) mountLetterWall($('#letter-wall'), $('#pagination'), wedding.couple);
  };
  if ($('#letter-form')) mountLetterForm($('#letter-form'), wedding, { ...options, onSent: showLetters });
  if (page === 'home') {
    renderHero(wedding);
    renderChapters(wedding);
    mountCountdown($('#countdown-title'), $('#countdown-body'), wedding);
    renderEvents(site);
    mountGallery($('#gallery'), gallery);
    mountVenues($('#venues'), events);
  }
  buildScrollEffects(() => {
    animate();
    if (page !== 'home') return [];
    heroScroll($('.hero'));
    tieKnot($('.knot path'));
    return [drawThread($('.story__track')), wedding.theme.particles && goldenDust($('.hero__particles'), wedding.theme.accent)];
  });
  // Letters load on their own, so a slow guestbook never delays the page.
  showLetters();
}

function setUpHeader() {
  const header = $('.site-header');
  const menu = $('#menu');
  const button = $('.site-header__menu');
  button.addEventListener('click', () => { openDialog(menu); button.setAttribute('aria-expanded', 'true'); });
  menu.addEventListener('close', () => button.setAttribute('aria-expanded', 'false'));
  $('.menu__close').addEventListener('click', () => menu.close());

  // In-page links glide, and work from inside the menu too.
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href^="#"]');
    const target = link && document.getElementById(link.hash.slice(1));
    if (!target) return;
    e.preventDefault();
    const go = () => {
      window.history.replaceState(null, '', link.hash);
      if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
      target.focus({ preventScroll: true });
      scrollToTarget(target);
    };
    if (!menu.open) { go(); return; }
    // The page is held still until the menu has finished closing.
    menu.addEventListener('close', go, { once: true });
    menu.close();
  });

  // Out of the way while reading on, back as soon as the visitor scrolls up.
  let lastY = window.scrollY;
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    if (Math.abs(y - lastY) < 6) return;
    header.classList.toggle('is-hidden', y > lastY && y > 200);
    header.classList.toggle('is-solid', y > (page === 'home' ? window.innerHeight * 0.8 : 40));
    lastY = y;
  }, { passive: true });

  // The header takes the tone of whichever section is underneath it.
  const observer = new IntersectionObserver((entries) => {
    entries.filter((entry) => entry.isIntersecting).forEach((entry) => { header.dataset.tone = entry.target.dataset.tone; });
  }, { rootMargin: '-4% 0px -95% 0px' });
  $$('section[data-tone]').forEach((section) => observer.observe(section));
}

async function start() {
  setUpHeader();
  startSmoothScroll();
  let site;
  try {
    // Headings are split by line, so fonts need to be in place first (but never for long).
    [site] = await Promise.all([loadSite(render), Promise.race([document.fonts.ready, new Promise((r) => { setTimeout(r, 1500); })])]);
  } catch (error) {
    root.classList.add('ready');
    document.body.append(h('p', { class: 'notice', role: 'alert' }, error.status === 401 ? 'Sign in to the admin area to see the preview.' : error.message));
    return;
  }
  render(site);
  root.classList.add('ready');
  if (isPreview) document.body.append(h('p', { class: 'notice' }, 'Preview: guests cannot see these changes until you publish.'));
  if (page === 'home' && $('.hero')) runIntro({ onReveal: () => heroEntrance($('.hero')), onMusic: () => player?.play() });
  const target = window.location.hash.length > 1 && !window.location.hash.includes('=') && document.getElementById(window.location.hash.slice(1));
  if (target) setTimeout(() => target.scrollIntoView(), 100);
}

start();
