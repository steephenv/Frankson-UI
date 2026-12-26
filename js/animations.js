import { $, $$, clamp } from './utils.js';

export const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const gsap = window.gsap;
const { ScrollTrigger, Lenis } = window;
export const canAnimate = Boolean(!calm && gsap && ScrollTrigger);
if (canAnimate) {
  gsap.registerPlugin(ScrollTrigger);
  gsap.defaults({ ease: 'expo.out', duration: 1.4 });
  ScrollTrigger.config({ ignoreMobileResize: true });
}

// ---- scrolling
let lenis;
export function startSmoothScroll() {
  if (!canAnimate || !Lenis || window.matchMedia('(pointer: coarse)').matches) return;
  lenis = new Lenis({ lerp: 0.11 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}
export function scrollToTarget(target) {
  if (lenis) lenis.scrollTo(target, { duration: 1.6 });
  else target.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
}
let locks = 0;
export function lockScroll(locked) {
  locks = Math.max(0, locks + (locked ? 1 : -1));
  document.documentElement.style.overflow = locks ? 'hidden' : '';
  if (locks) lenis?.stop(); else lenis?.start();
}
/** Opens a <dialog> with the page held still behind it. */
export function openDialog(dialog) {
  dialog.showModal();
  lockScroll(true);
  dialog.addEventListener('close', () => lockScroll(false), { once: true });
}

// ---- reusable reveals, chosen in HTML with data-reveal
function splitWords(element) {
  const words = element.textContent.trim().split(/\s+/);
  element.replaceChildren(...words.flatMap((word, i) => {
    const span = document.createElement('span');
    span.className = 'word';
    span.textContent = word;
    return i ? [' ', span] : [span];
  }));
  return $$('.word', element);
}

/** Groups words by the line they landed on, so each line can rise from behind a mask. */
function splitLines(element) {
  const lines = [];
  for (const word of splitWords(element)) {
    const last = lines.at(-1);
    if (last && Math.abs(last.top - word.offsetTop) < 4) last.words.push(word.textContent);
    else lines.push({ top: word.offsetTop, words: [word.textContent] });
  }
  element.replaceChildren(...lines.flatMap(({ words }, i) => {
    const mask = document.createElement('span');
    const line = document.createElement('span');
    mask.className = 'line-mask';
    line.className = 'line';
    line.textContent = words.join(' ');
    mask.append(line);
    return i ? [' ', mask] : [mask];
  }));
  return $$('.line', element);
}

const trigger = (element, start = 'top 82%') => ({ trigger: element, start, once: true });

const REVEALS = {
  lines(element) {
    const text = element.textContent;
    gsap.from(splitLines(element), {
      yPercent: 110, stagger: 0.12, scrollTrigger: trigger(element),
      onComplete: () => { element.textContent = text; }, // lets the heading re-wrap on resize
    });
  },
  words(element) {
    gsap.fromTo(splitWords(element), { opacity: 0.14 }, {
      opacity: 1, stagger: 0.1, ease: 'none', scrollTrigger: { trigger: element, start: 'top 78%', end: 'bottom 48%', scrub: 0.6 },
    });
  },
  rise: (element) => gsap.from(element, { y: 36, autoAlpha: 0, scrollTrigger: trigger(element, 'top 90%') }),
  'clip-up': (element) => gsap.fromTo(element, { clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', duration: 1.9, scrollTrigger: trigger(element) }),
  'clip-left': (element) => gsap.fromTo(element, { clipPath: 'inset(0 0 0 100%)' }, { clipPath: 'inset(0 0 0 0%)', duration: 1.9, scrollTrigger: trigger(element) }),
  'clip-right': (element) => gsap.fromTo(element, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 1.9, scrollTrigger: trigger(element) }),
};

function parallax(image) {
  gsap.fromTo(image, { yPercent: -13 }, {
    yPercent: 0, ease: 'none', scrollTrigger: { trigger: image.parentElement, start: 'top bottom', end: 'bottom top', scrub: true },
  });
}

/** Adds reveals and parallax to everything inside root that asks for them. */
export function animate(root = document) {
  if (!canAnimate) return;
  $$('[data-reveal]', root).forEach((element) => REVEALS[element.dataset.reveal]?.(element));
  $$('[data-parallax]', root).forEach(parallax);
}

/** Draws the golden thread through every chapter's knot and lets scrolling pull it along. */
export function drawThread(track) {
  const svg = $('.thread', track);
  const line = $('.thread__line', svg);
  const knots = $$('.chapter__knot', track);
  let progressPoints = [];

  const layout = () => {
    const box = track.getBoundingClientRect();
    if (!box.width) return;
    svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
    const points = knots.map((knot) => {
      const r = knot.getBoundingClientRect();
      return { x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height / 2 };
    });
    const first = points[0];
    if (!first) return;
    const stops = [{ x: first.x, y: 0 }, ...points, { x: points.at(-1).x, y: box.height }];
    const path = stops.slice(1).reduce((d, p, i) => {
      const from = stops[i];
      const bend = (p.y - from.y) / 2;
      return `${d} C${from.x} ${from.y + bend} ${p.x} ${p.y - bend} ${p.x} ${p.y}`;
    }, `M${stops[0].x} 0`);
    $$('path', svg).forEach((p) => p.setAttribute('d', path));

    // Where along the path each knot sits, so it can fill as the thread reaches it.
    const ghost = $('.thread__ghost', svg);
    const total = ghost.getTotalLength();
    progressPoints = points.map(({ y }) => {
      let low = 0;
      let high = total;
      for (let i = 0; i < 14; i += 1) {
        const middle = (low + high) / 2;
        if (ghost.getPointAtLength(middle).y < y) low = middle; else high = middle;
      }
      return low / total;
    });
  };
  layout();
  const observer = new ResizeObserver(layout);
  observer.observe(track);
  if (!canAnimate) { knots.forEach((k) => k.classList.add('is-passed')); return () => observer.disconnect(); }

  gsap.fromTo(line, { strokeDashoffset: 1 }, {
    strokeDashoffset: 0, ease: 'none',
    scrollTrigger: {
      trigger: track, start: 'top 62%', end: 'bottom 62%', scrub: 0.5,
      onUpdate: ({ progress }) => knots.forEach((knot, i) => knot.classList.toggle('is-passed', progress >= progressPoints[i])),
    },
  });
  return () => observer.disconnect();
}

export function tieKnot(path) {
  if (!canAnimate || !path) return;
  gsap.fromTo(path, { strokeDashoffset: 1 }, {
    strokeDashoffset: 0, duration: 3.4, ease: 'power2.inOut', scrollTrigger: trigger(path.closest('svg'), 'top 88%'),
  });
}

/** Slow golden dust. Draws only while the hero is on screen. */
export function goldenDust(canvas, color) {
  if (!canAnimate) return () => {};
  const context = canvas.getContext('2d');
  const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
  let width = 0;
  let height = 0;
  let frame = 0;
  let last = 0;
  const count = window.innerWidth < 860 ? 22 : 54;
  const motes = Array.from({ length: count }, () => ({
    x: Math.random(), y: Math.random(), r: 0.5 + Math.random() ** 3 * 2.6, speed: 0.006 + Math.random() * 0.014, phase: Math.random() * 7,
  }));
  const resize = () => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
  };
  const draw = (now) => {
    const step = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    context.fillStyle = color;
    for (const mote of motes) {
      mote.y -= mote.speed * step;
      if (mote.y < -0.02) mote.y = 1.02;
      const x = (mote.x + Math.sin(now / 4200 + mote.phase) * 0.012) * width;
      context.globalAlpha = 0.28 + 0.42 * (0.5 + 0.5 * Math.sin(now / 1300 + mote.phase * 3));
      context.beginPath();
      context.arc(x, mote.y * height, mote.r, 0, Math.PI * 2);
      context.fill();
    }
    frame = requestAnimationFrame(draw);
  };
  const visibility = new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame);
    if (entry.isIntersecting) frame = requestAnimationFrame(draw);
  });
  resize();
  window.addEventListener('resize', resize);
  visibility.observe(canvas);
  return () => { cancelAnimationFrame(frame); visibility.disconnect(); window.removeEventListener('resize', resize); context.clearRect(0, 0, width, height); };
}

/** The first shot: bars part, the picture settles, the names rise. */
export function heroEntrance(hero) {
  if (!canAnimate) return;
  gsap.timeline()
    .fromTo($$('.hero__bar', hero), { scaleY: 1 }, { scaleY: 0, duration: 2.4, ease: 'expo.inOut' }, 0)
    .fromTo($('[data-hero-media]', hero), { scale: 1.18 }, { scale: 1, duration: 3.6, ease: 'expo.out' }, 0)
    .from($$('[data-hero-line]', hero), { yPercent: 115, duration: 2, stagger: 0.18 }, 0.7)
    .from($$('[data-hero-item]', hero), { autoAlpha: 0, y: 18, duration: 1.6, stagger: 0.15 }, 1.3);
}
export function heroScroll(hero) {
  if (!canAnimate) return;
  const scrollTrigger = { trigger: hero, start: 'top top', end: 'bottom top', scrub: true };
  gsap.to($('[data-hero-media] > :first-child', hero), { yPercent: 14, ease: 'none', scrollTrigger });
  gsap.to($('.hero__content', hero), { yPercent: -22, ease: 'none', scrollTrigger });
}

/** Seal breaks, flap lifts, card rises. Works on any .envelope that contains a card. */
export function openEnvelope(envelope) {
  const seal = $('.seal', envelope);
  return gsap.timeline()
    .to(seal, { scale: 0.92, duration: 0.18, ease: 'power2.out' })
    .to(seal, { scale: 1.25, autoAlpha: 0, duration: 0.5, ease: 'power2.in' })
    .to($('.envelope__flap', envelope), { rotateX: 180, duration: 1, ease: 'power2.inOut' }, '-=.15')
    .set($('.envelope__flap', envelope), { zIndex: 0 }, '-=.5')
    .set($('.envelope__card', envelope), { zIndex: 1 }, '<')
    .set($('.envelope__pocket', envelope), { zIndex: 2 }, '<')
    .to($('.envelope__card', envelope), { yPercent: -62, duration: 1.2, ease: 'power3.inOut' }, '-=.15');
}

/** The reverse, used when a guest sends a letter: card sinks, flap closes, seal is pressed. */
export function sealEnvelope(envelope) {
  if (!canAnimate) return;
  const parts = { flap: $('.envelope__flap', envelope), card: $('.envelope__card', envelope), pocket: $('.envelope__pocket', envelope) };
  gsap.timeline()
    .set(parts.flap, { rotateX: 180, zIndex: 0 })
    .set(parts.card, { yPercent: -62, zIndex: 1 })
    .set(parts.pocket, { zIndex: 2 })
    .set($('.seal', envelope), { autoAlpha: 0, scale: 1.7, zIndex: 4 })
    .to(parts.card, { yPercent: 0, duration: 1.1, ease: 'power3.inOut' }, 0.3)
    .to(parts.flap, { rotateX: 0, duration: 0.9, ease: 'power2.inOut' })
    .set(parts.flap, { zIndex: 3 }, '-=.45')
    .to($('.seal', envelope), { autoAlpha: 1, scale: 1, duration: 0.55, ease: 'back.out(2)' });
}

let context;
let cleanups = [];
/** Builds all scroll effects, replacing any from an earlier render. */
export function buildScrollEffects(setup) {
  context?.revert();
  cleanups.forEach((clean) => clean?.());
  cleanups = [];
  const run = () => { cleanups = setup().filter(Boolean); };
  if (!canAnimate) { run(); return; }
  context = gsap.context(run);
  ScrollTrigger.refresh();
}
export const refreshScroll = () => canAnimate && ScrollTrigger.refresh();
