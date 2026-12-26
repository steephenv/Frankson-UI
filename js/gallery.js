import { $, h, icon, mediaUrl, picture, posterFor } from './utils.js';
import { animate, canAnimate, gsap, openDialog, refreshScroll } from './animations.js';

const FIRST = 7;
const STEP = 6;
const ratioOf = (item) => (item.width && item.height ? item.width / item.height : 1.5);

// ---- lightbox
function createLightbox() {
  let items = [];
  let index = 0;
  const stage = h('div', { class: 'lightbox__stage' });
  const caption = h('p', { class: 'lightbox__caption', 'aria-live': 'polite' });
  const count = h('p', { class: 'lightbox__count' });
  const dialog = h('dialog', { class: 'lightbox', 'aria-label': 'Photograph' },
    h('button', { class: 'lightbox__close', type: 'button', 'aria-label': 'Close', onclick: () => dialog.close() }, icon('close')),
    stage,
    h('div', { class: 'lightbox__bar' },
      caption, count,
      h('button', { type: 'button', 'aria-label': 'Previous photograph', onclick: () => step(-1) }, icon('prev')),
      h('button', { type: 'button', 'aria-label': 'Next photograph', onclick: () => step(1) }, icon('next'))));

  const label = (item) => item.caption || `${item.category} photograph`;

  function show(direction = 0, from = null) {
    const item = items[index];
    const old = $('img:last-of-type', stage);
    const next = picture(item.url, { alt: label(item), sizes: '100vw', eager: true, draggable: 'false' });
    stage.append(next);
    caption.textContent = item.caption;
    count.textContent = `${index + 1} of ${items.length}`;
    const neighbour = items[(index + (direction || 1) + items.length) % items.length];
    if (neighbour) picture(neighbour.url, { eager: true, sizes: '100vw' }); // warms the cache

    if (!canAnimate) { old?.remove(); return; }
    if (from) {
      const box = stage.getBoundingClientRect();
      gsap.from(next, {
        x: from.left + from.width / 2 - box.width / 2, y: from.top + from.height / 2 - box.height / 2,
        scale: Math.max(0.12, from.width / box.width), autoAlpha: 0, duration: 1.1,
      });
      return;
    }
    if (old) gsap.to(old, { x: -direction * 90, autoAlpha: 0, duration: 0.5, ease: 'power2.out', onComplete: () => old.remove() });
    gsap.fromTo(next, { x: direction * 140, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.9 });
  }
  function step(direction) {
    if (items.length < 2) return;
    index = (index + direction + items.length) % items.length;
    show(direction);
  }

  dialog.addEventListener('keydown', (e) => {
    const direction = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (direction) { e.preventDefault(); step(direction); }
  });
  let start = null;
  stage.addEventListener('pointerdown', (e) => { start = e.isPrimary ? { x: e.clientX, y: e.clientY } : null; });
  window.addEventListener('pointerup', (e) => {
    if (!start || !dialog.open) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    start = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) step(dx < 0 ? 1 : -1);
  });
  dialog.addEventListener('close', () => stage.replaceChildren());

  return {
    dialog,
    open(list, position, source) {
      items = list;
      index = position;
      openDialog(dialog);
      show(0, source.getBoundingClientRect());
    },
  };
}
let lightbox;

function photo(item, list, { sizes, className = '', children = [] }) {
  const button = h('button', {
    class: `photo ${className}`, type: 'button', 'aria-label': `Open photograph: ${item.caption || item.category}`,
    onclick: () => lightbox.open(list, list.indexOf(item), button),
  }, picture(item.url, { sizes, width: item.width, height: item.height }), ...children);
  return button;
}

// ---- masonry with deliberately uneven columns
const columnWidths = () => (window.innerWidth < 860 ? [5, 4] : [5, 3.4, 4.2]);

function layoutMasonry(holder, shown, list) {
  const widths = columnWidths();
  const total = widths.reduce((a, b) => a + b);
  const heights = widths.map((_, i) => (i === 1 ? 0.5 : 0)); // the second column hangs lower
  const columns = widths.map((width, i) => h('div', {
    class: 'gallery__column', style: { flex: `${width} 1 0`, 'padding-top': i === 1 ? 'clamp(2rem, 7vw, 7rem)' : '0' },
  }));
  for (const item of shown) {
    const i = heights.indexOf(Math.min(...heights));
    const button = photo(item, list, { sizes: `${Math.round((widths[i] / total) * 100)}vw` });
    button.dataset.reveal = 'clip-up';
    button.style.aspectRatio = ratioOf(item);
    columns[i].append(button);
    heights[i] += widths[i] / ratioOf(item);
  }
  holder.replaceChildren(...columns);
}

function dragToScroll(track) {
  let start = null;
  track.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') start = { x: e.clientX, left: track.scrollLeft }; });
  window.addEventListener('pointermove', (e) => {
    if (!start) return;
    const moved = e.clientX - start.x;
    if (Math.abs(moved) > 5) track.classList.add('is-dragging');
    track.scrollLeft = start.left - moved;
  });
  window.addEventListener('pointerup', () => { start = null; setTimeout(() => track.classList.remove('is-dragging')); });
  track.addEventListener('dragstart', (e) => e.preventDefault());
}

function mountFilm(holder, film) {
  holder.replaceChildren();
  if (!film) return;
  const video = h('video', { preload: 'none', playsinline: true, src: mediaUrl(film.url) });
  const poster = posterFor(film);
  const still = poster && picture(poster, { sizes: '100vw' });
  const play = h('button', {
    class: 'film__play', type: 'button', 'aria-label': 'Play the film',
    onclick: () => {
      video.controls = true;
      still && still.remove();
      play.remove();
      video.focus();
      document.dispatchEvent(new CustomEvent('film:play')); // quietens the music
      video.play();
    },
  }, icon('play'));
  holder.append(h('figure', { class: 'film' },
    h('div', { class: 'film__frame', style: { 'aspect-ratio': film.width && film.height ? `${film.width} / ${film.height}` : '16 / 9' }, dataset: { reveal: 'clip-up' } }, video, still, play),
    film.caption && h('figcaption', {}, film.caption)));
}

let resizeHandler;
export function mountGallery(section, gallery) {
  if (!lightbox) { lightbox = createLightbox(); document.body.append(lightbox.dialog); }
  const images = gallery.filter((item) => item.mediaType === 'image');
  section.hidden = gallery.length === 0;

  const lead = images.find((item) => item.featured) ?? images[0];
  $('#gallery-hero', section).replaceChildren(...(lead ? [photo(lead, images, {
    sizes: '100vw', className: 'gallery__lead', children: [h('span', { class: 'gallery__lead-caption' }, lead.caption)],
  })] : []));
  mountFilm($('#film', section), gallery.find((item) => item.mediaType === 'video'));

  const masonry = $('#gallery-masonry', section);
  const strip = $('#filmstrip', section);
  const more = $('#gallery-more', section);
  const filters = $('#gallery-filters', section);
  let category = null;
  let limit = FIRST;

  const render = ({ fresh = true } = {}) => {
    const list = category ? images.filter((item) => item.category === category) : images;
    const rest = category ? list : list.filter((item) => item !== lead);
    layoutMasonry(masonry, rest.slice(0, limit), list);
    // Photographs not yet in the arrangement wait on the filmstrip.
    const waiting = rest.slice(limit);
    more.hidden = waiting.length === 0;
    strip.hidden = waiting.length < 3;
    const track = h('div', { class: 'filmstrip__track', tabindex: '0', role: 'group', 'aria-label': 'More photographs, scroll sideways' },
      waiting.map((item) => {
        const frame = photo(item, list, { sizes: '40vw' });
        frame.style.aspectRatio = ratioOf(item);
        return frame;
      }));
    dragToScroll(track);
    strip.replaceChildren(track);
    if (!fresh) { animate(masonry); refreshScroll(); }
  };
  const categories = [...new Set(images.map((item) => item.category))];
  filters.hidden = categories.length < 2;
  filters.replaceChildren(...[null, ...categories].map((name) => h('button', {
    type: 'button', 'aria-pressed': String(name === null),
    onclick: (e) => {
      category = name;
      limit = FIRST;
      [...filters.children].forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
      render({ fresh: false });
    },
  }, name ?? 'Everything')));
  more.onclick = () => {
    limit += STEP;
    const count = masonry.querySelectorAll('.photo').length;
    render({ fresh: false });
    masonry.querySelectorAll('.photo')[count]?.focus({ preventScroll: true });
  };

  let columns = columnWidths().length;
  window.removeEventListener('resize', resizeHandler);
  resizeHandler = () => {
    if (columnWidths().length === columns) return;
    columns = columnWidths().length;
    render({ fresh: false });
  };
  window.addEventListener('resize', resizeHandler);
  render();
}
