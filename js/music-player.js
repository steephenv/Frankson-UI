import { h, icon, mediaUrl } from './utils.js';

const POSITION_KEY = 'music-position';
const storage = {
  get: () => { try { return Number(sessionStorage.getItem(POSITION_KEY)) || 0; } catch { return 0; } },
  set: (value) => { try { sessionStorage.setItem(POSITION_KEY, value); } catch { /* storage blocked */ } },
};

/** Creates the floating player. Nothing is downloaded or played until the visitor asks. */
export function createMusicPlayer({ url, title, credit }) {
  const audio = new Audio();
  audio.preload = 'none';
  audio.loop = true;
  audio.crossOrigin = 'anonymous'; // lets the visualiser read audio served by Cloudinary
  audio.src = mediaUrl(url);
  let gain;
  let analyser;
  let volume = 0.6;
  let muted = false;
  let frame = 0;

  const bars = Array.from({ length: 5 }, () => h('i'));
  const visual = h('span', { class: 'player__bars', 'aria-hidden': 'true' }, bars);
  const toggle = h('button', { type: 'button', title: [title, credit].filter(Boolean).join('. '), onclick: () => (audio.paused ? play() : pause()) }, visual);
  const mute = h('button', { type: 'button', onclick: () => { muted = !muted; apply(); } });
  const slider = h('input', { type: 'range', min: 0, max: 1, step: 0.01, value: volume, 'aria-label': 'Music volume', oninput: () => { volume = Number(slider.value); muted = volume === 0; apply(); } });
  const root = h('div', { class: 'player', role: 'group', 'aria-label': 'Music' }, toggle, h('div', { class: 'player__more' }, mute, slider));

  function apply(ramp = 0.15) {
    const level = muted ? 0 : volume;
    if (gain) gain.gain.linearRampToValueAtTime(level, gain.context.currentTime + ramp); else audio.volume = level;
    mute.replaceChildren(icon(muted ? 'muted' : 'sound'));
    mute.setAttribute('aria-label', muted ? 'Unmute music' : 'Mute music');
  }
  function describe() {
    root.classList.toggle('is-playing', !audio.paused);
    toggle.setAttribute('aria-label', audio.paused ? `Play music: ${title}` : 'Pause music');
    if (audio.paused) bars.forEach((bar) => { bar.style.transform = ''; });
  }
  function connect() {
    if (gain) return;
    const context = new AudioContext();
    gain = context.createGain();
    gain.gain.value = 0;
    analyser = context.createAnalyser();
    analyser.fftSize = 128;
    analyser.smoothingTimeConstant = 0.85;
    context.createMediaElementSource(audio).connect(gain).connect(analyser).connect(context.destination);
  }
  function visualise() {
    const levels = new Uint8Array(analyser.frequencyBinCount);
    const draw = () => {
      analyser.getByteFrequencyData(levels);
      bars.forEach((bar, i) => { bar.style.transform = `scaleY(${0.18 + (levels[1 + i * 2] / 255) * 0.82})`; });
      frame = requestAnimationFrame(draw);
    };
    cancelAnimationFrame(frame);
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) draw();
  }
  async function play() {
    try {
      connect();
      await gain.context.resume();
      if (!audio.currentTime) audio.currentTime = storage.get();
      await audio.play();
      apply(2.5);
      visualise();
    } catch (error) {
      console.warn('Music could not start:', error.message);
    }
  }
  function pause() { audio.pause(); }

  audio.addEventListener('play', describe);
  audio.addEventListener('pause', () => { cancelAnimationFrame(frame); storage.set(audio.currentTime); describe(); });
  window.addEventListener('pagehide', () => { if (!audio.paused) storage.set(audio.currentTime); });
  document.addEventListener('film:play', pause);
  apply();
  describe();
  document.body.append(root);
  return { play, pause, remove: () => { pause(); root.remove(); } };
}
