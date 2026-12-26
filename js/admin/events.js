import { apiRequest } from '../api.js';
import { h } from '../utils.js';
import { field } from '../forms.js';
import { adminRequest, checkbox, fromZonedInput, mediaField, publishBar, startPage, toZonedInput } from './common.js';

startPage('Events', async ({ body }) => {
  const [{ data: events }, { data: wedding }] = await Promise.all([adminRequest('/events'), apiRequest('/wedding')]);
  const timezone = wedding.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;

  function editor(event) {
    const input = (name, value, props = {}) => h('input', { name, value, ...props });
    const form = h('form', { class: 'grid' },
      field('Title', input('title', event.title, { maxlength: 120 })),
      field('Starts', input('startsAt', toZonedInput(event.startsAt, timezone), { type: 'datetime-local' }), { hint: `${timezone} time` }),
      field('Ends', input('endsAt', toZonedInput(event.endsAt, timezone), { type: 'datetime-local' }), { hint: `${timezone} time` }),
      field('Venue', input('venueName', event.venueName, { maxlength: 160 })),
      field('Address', input('address', event.address, { maxlength: 300 })),
      field('Latitude', input('lat', event.coordinates.lat, { type: 'number', step: 'any' }), { hint: 'In Google Maps, right-click the venue to copy both numbers' }),
      field('Longitude', input('lng', event.coordinates.lng, { type: 'number', step: 'any' })),
      field('Directions link', input('directionsUrl', event.directionsUrl, { type: 'url' }), { optional: true, hint: 'Left empty, directions go to the coordinates' }),
      h('div', { class: 'wide' }, field('Description', h('textarea', { name: 'description', maxlength: 600, rows: 3 }, event.description))),
      mediaField('Venue photograph', 'coverImage', event.coverImage),
      checkbox('published', 'Show this event on the website', event.published));
    const block = h('section', { class: 'block' }, h('h2', {}, event.type === 'wedding' ? 'Wedding' : 'Betrothal'));
    block.append(publishBar({
      endpoint: `/events/${event.id}`, form, hasDraft: event.hasDraft,
      collect() {
        const f = form.elements;
        const text = (...names) => Object.fromEntries(names.map((n) => [n, f[n].value]));
        return {
          ...text('title', 'venueName', 'address', 'directionsUrl', 'description', 'coverImage'),
          startsAt: fromZonedInput(f.startsAt.value, timezone), endsAt: fromZonedInput(f.endsAt.value, timezone),
          coordinates: { lat: f.lat.valueAsNumber, lng: f.lng.valueAsNumber }, published: f.published.checked,
        };
      },
      onResult: (fresh) => block.replaceWith(editor(fresh)),
    }), form);
    return block;
  }
  body.replaceChildren(...events.map(editor));
});
