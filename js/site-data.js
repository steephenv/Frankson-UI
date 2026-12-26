import { apiRequest } from './api.js';
import fallback from './content.js';

const CACHE_KEY = 'wedding-site';
export const isPreview = new URLSearchParams(window.location.search).has('preview');

const readCache = () => {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY)); } catch { return null; }
};
const writeCache = (site) => {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(site)); } catch { /* storage blocked or full */ }
};

async function fetchGallery() {
  const first = await apiRequest('/gallery?limit=100');
  const rest = await Promise.all(Array.from({ length: first.meta.pages - 1 }, (_, i) => apiRequest(`/gallery?limit=100&page=${i + 2}`)));
  return [first, ...rest].flatMap((page) => page.data);
}

async function fetchSite() {
  if (isPreview) return (await apiRequest('/admin/preview')).data;
  const [wedding, events, gallery] = await Promise.all([apiRequest('/wedding'), apiRequest('/events'), fetchGallery()]);
  return { wedding: wedding.data, events: events.data, gallery };
}

/**
 * Resolves quickly with the best content available: the API if it answers in time, otherwise the last
 * visit's copy, otherwise content.js. If the API answers later with something different, onUpdate receives it.
 */
export async function loadSite(onUpdate) {
  if (isPreview) return fetchSite();
  const request = fetchSite().then((site) => { writeCache(site); return site; });
  const saved = readCache() ?? fallback;
  const timeout = new Promise((resolve) => { setTimeout(resolve, 2500, null); });
  const site = await Promise.race([request, timeout]).catch(() => null);
  if (site) return site;
  request.then((fresh) => {
    if (JSON.stringify(fresh) !== JSON.stringify(saved)) onUpdate(fresh);
  }).catch(() => { /* offline: the saved copy stays */ });
  return saved;
}
