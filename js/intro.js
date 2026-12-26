import { $ } from './utils.js';
import { canAnimate, gsap, lockScroll, openEnvelope } from './animations.js';

const root = document.documentElement;

/** Plays the envelope opening if it is due, and calls onReveal as the first frame appears. */
export function runIntro({ onReveal, onMusic }) {
  const intro = $('#intro');
  if (!intro || !root.classList.contains('intro-pending') || !canAnimate) {
    root.classList.remove('intro-pending');
    onReveal();
    return;
  }
  const page = [...document.body.children].filter((node) => node !== intro);
  page.forEach((node) => { node.inert = true; });
  window.scrollTo(0, 0);
  lockScroll(true);
  let left = false;

  const finish = () => {
    try { sessionStorage.setItem('intro-seen', '1'); } catch { /* storage blocked */ }
    root.classList.remove('intro-pending');
  };
  const reveal = () => {
    page.forEach((node) => { node.inert = false; });
    lockScroll(false);
    onReveal();
  };
  const leave = ({ music = false, skip = false } = {}) => {
    if (left) return;
    left = true;
    if (music) onMusic();
    if (skip) {
      reveal();
      gsap.to(intro, { autoAlpha: 0, duration: 0.6, ease: 'power2.out', onComplete: finish });
      return;
    }
    const card = $('.envelope__card', intro);
    openEnvelope($('#intro-envelope'))
      .to($('.intro__actions', intro), { autoAlpha: 0, y: 20, duration: 0.5 }, 0)
      .to($$parts(intro), { yPercent: 130, autoAlpha: 0, duration: 1.3, ease: 'power3.in' }, '-=.2')
      .to(card, { scale: 1.35, yPercent: 0, duration: 1.4, ease: 'power3.inOut' }, '<')
      .add(reveal, '-=.05')
      .to(card, { scale: 5, autoAlpha: 0, duration: 1.3, ease: 'power3.in' }, '<')
      .to(intro, { autoAlpha: 0, duration: 1.1, ease: 'power2.inOut', onComplete: finish }, '<.35');
  };
  $('#intro-seal').addEventListener('click', () => leave());
  $('#intro-quiet').addEventListener('click', () => leave());
  $('#intro-music').addEventListener('click', () => leave({ music: true }));
  $('#intro-skip').addEventListener('click', () => leave({ skip: true }));
  intro.addEventListener('keydown', (e) => { if (e.key === 'Escape') leave({ skip: true }); });

  gsap.from($('#intro-envelope'), { y: 70, autoAlpha: 0, rotate: -3, duration: 1.9 });
  gsap.from([$('.intro__actions'), $('#intro-skip')], { autoAlpha: 0, duration: 1.4, delay: 0.9, ease: 'power1.out' });
}
const $$parts = (intro) => ['.envelope__back', '.envelope__pocket', '.envelope__flap'].map((s) => $(s, intro));
