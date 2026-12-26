import { h } from './utils.js';
import { canAnimate, gsap } from './animations.js';

const UNITS = [['Days', 86_400_000], ['Hours', 3_600_000], ['Minutes', 60_000], ['Seconds', 1000]];
let timer;

function setDigits(holder, text) {
  while (holder.children.length < text.length) holder.append(h('span', { class: 'countdown__digit' }, h('span', {}, ' ')));
  while (holder.children.length > text.length) holder.lastChild.remove();
  [...text].forEach((digit, i) => {
    const cell = holder.children[i];
    const old = cell.lastChild;
    if (old.textContent === digit) return;
    const next = h('span', {}, digit);
    if (!canAnimate || document.hidden) { cell.replaceChildren(next); return; }
    cell.replaceChildren(old, next);
    gsap.to(old, { yPercent: -100, duration: 0.7, onComplete: () => old.remove() });
    gsap.from(next, { yPercent: 100, duration: 0.7 });
  });
}

/** Counts to an absolute moment, so it is right for guests in every timezone. */
export function mountCountdown(title, body, { weddingDate, content }) {
  clearInterval(timer);
  const target = new Date(weddingDate).getTime();
  const { heading, afterHeading, afterMessage } = content.countdown;

  const celebrate = () => {
    clearInterval(timer);
    title.textContent = afterHeading;
    body.replaceChildren(h('p', { class: 'countdown__after' }, afterMessage));
  };
  if (Date.now() >= target) { celebrate(); return; }

  title.textContent = heading;
  const values = UNITS.map(() => h('span', { class: 'countdown__value numerals' }));
  const summary = h('p', { class: 'visually-hidden' });
  body.replaceChildren(
    summary,
    h('div', { class: 'countdown__units', 'aria-hidden': 'true' },
      UNITS.map(([label], i) => h('div', { class: 'countdown__unit' }, values[i], h('span', { class: 'countdown__label' }, label)))),
  );
  const tick = () => {
    let left = target - Date.now();
    if (left <= 0) { celebrate(); return; }
    UNITS.forEach(([, size], i) => {
      const amount = Math.floor(left / size);
      left -= amount * size;
      setDigits(values[i], String(amount).padStart(2, '0'));
    });
  };
  summary.textContent = `${Math.floor((target - Date.now()) / UNITS[0][1])} days to go.`;
  tick();
  timer = setInterval(tick, 1000);
}
