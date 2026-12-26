import { h } from './utils.js';

const { GOOGLE_MAPS_API_KEY } = window.APP_CONFIG;

export function directionsUrl({ directionsUrl: custom, coordinates }) {
  return custom || `https://www.google.com/maps/dir/?api=1&destination=${coordinates.lat},${coordinates.lng}`;
}

// ---- without a key: Google's embeddable map, one venue at a time
function embeddedMap(holder) {
  const frame = h('iframe', { title: 'Map', referrerpolicy: 'no-referrer-when-downgrade', allowfullscreen: true });
  holder.replaceChildren(frame);
  return (event) => {
    const { lat, lng } = event.coordinates;
    frame.title = `Map of ${event.venueName}`;
    frame.src = `https://www.google.com/maps?q=${lat},${lng}&z=16&hl=en&output=embed`;
  };
}

// ---- with a key: one styled map with a marker for each celebration
const STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#e6d9c8' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#766457' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#f5f0e8' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#f5f0e8' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#c9bcae' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
];

function loadGoogleMaps() {
  return new Promise((resolve, reject) => {
    window.initWeddingMap = () => resolve(window.google.maps);
    window.gm_authFailure = () => reject(new Error('Google Maps rejected the API key'));
    document.head.append(h('script', {
      src: `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GOOGLE_MAPS_API_KEY)}&callback=initWeddingMap&loading=async`,
      async: true, onerror: () => reject(new Error('Google Maps could not be loaded')),
    }));
  });
}

async function styledMap(holder, events, onSelect) {
  const maps = await loadGoogleMaps();
  const canvas = h('div', { class: 'venues__canvas' });
  holder.replaceChildren(canvas);
  const map = new maps.Map(canvas, { styles: STYLE, disableDefaultUI: true, zoomControl: true, gestureHandling: 'cooperative' });
  const bounds = new maps.LatLngBounds();
  const popup = new maps.InfoWindow();
  const markers = new Map(events.map((event) => {
    bounds.extend(event.coordinates);
    const marker = new maps.Marker({
      map, position: event.coordinates, title: event.title,
      icon: {
        path: 'M0 0C-7-9-11-14-11-20A11 11 0 0 1 11-20C11-14 7-9 0 0Z', scale: 1.5, strokeWeight: 1, strokeColor: '#F5F0E8',
        fillOpacity: 1, fillColor: event.type === 'wedding' ? '#A77F79' : '#766457',
      },
    });
    marker.addListener('click', () => onSelect(event));
    return [event.type, marker];
  }));
  if (events.length > 1) map.fitBounds(bounds, 90); else { map.setCenter(events[0].coordinates); map.setZoom(15); }
  return (event) => {
    popup.setContent(h('strong', {}, `${event.title}, ${event.venueName}`));
    popup.open({ map, anchor: markers.get(event.type) });
    map.panTo(event.coordinates);
  };
}

export function mountVenues(section, events) {
  section.hidden = events.length === 0;
  if (!events.length) return;
  const map = section.querySelector('#map');
  let focusMap = () => {};
  let selected = events[0];

  const rows = events.map((event) => {
    const button = h('button', { class: 'venue__select', type: 'button', onclick: () => select(event) },
      h('span', { class: 'venue__pin', 'aria-hidden': 'true' }),
      h('span', {}, h('span', { class: 'venue__name' }, event.venueName), event.title));
    const row = h('div', { class: 'venue' }, button,
      h('div', { class: 'venue__more' },
        h('p', {}, event.address),
        h('a', { class: 'link', href: directionsUrl(event), target: '_blank', rel: 'noopener' }, 'Get directions')));
    return { event, button, row };
  });
  function select(event) {
    selected = event;
    rows.forEach((row) => row.button.setAttribute('aria-pressed', String(row.event === event)));
    focusMap(event);
  }
  section.querySelector('#venue-list').replaceChildren(...rows.map(({ row }) => row));
  select(selected);

  // The map is heavy, so it loads only when the visitor gets close to it.
  const observer = new IntersectionObserver(async ([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    const embed = () => { focusMap = embeddedMap(map); focusMap(selected); };
    if (!GOOGLE_MAPS_API_KEY) { embed(); return; }
    try { focusMap = await styledMap(map, events, select); } catch (error) { console.warn(error.message); embed(); }
  }, { rootMargin: '2500px' });
  observer.observe(map);
}
