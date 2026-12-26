import { downloadFile, h } from './utils.js';

const stamp = (date) => new Date(date).toISOString().replace(/[-:]|\.\d{3}/g, '');
const escapeIcs = (text) => text.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');

/** RFC 5545 lines are limited to 75 bytes; longer ones continue after a space. */
function fold(line) {
  const parts = [];
  let current = '';
  let size = 0;
  for (const char of line) {
    const bytes = new TextEncoder().encode(char).length;
    if (size + bytes > 73) { parts.push(current); current = ''; size = 0; }
    current += char;
    size += bytes;
  }
  return [...parts, current].join('\r\n ');
}

const title = (event, couple) => `${event.title}: ${couple}`;

export function toIcs(event, couple) {
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Wedding//EN', 'BEGIN:VEVENT',
    `UID:${event.type}-${event.id ?? 'event'}@wedding`,
    `DTSTAMP:${stamp(Date.now())}`,
    `DTSTART:${stamp(event.startsAt)}`,
    `DTEND:${stamp(event.endsAt)}`,
    `SUMMARY:${escapeIcs(title(event, couple))}`,
    `LOCATION:${escapeIcs(`${event.venueName}, ${event.address}`)}`,
    `DESCRIPTION:${escapeIcs(event.description ?? '')}`,
    'END:VEVENT', 'END:VCALENDAR', '',
  ].map(fold).join('\r\n');
}

export function googleCalendarUrl(event, couple) {
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({
    action: 'TEMPLATE',
    text: title(event, couple),
    dates: `${stamp(event.startsAt)}/${stamp(event.endsAt)}`,
    location: `${event.venueName}, ${event.address}`,
    details: event.description ?? '',
  })}`;
}

export function calendarMenu(event, couple) {
  const menu = h('details', { class: 'calendar' },
    h('summary', { class: 'link' }, 'Add to calendar'),
    h('div', { class: 'calendar__menu' },
      h('a', { href: googleCalendarUrl(event, couple), target: '_blank', rel: 'noopener' }, 'Google Calendar'),
      h('button', {
        type: 'button',
        onclick: () => downloadFile(new Blob([toIcs(event, couple)], { type: 'text/calendar' }), `${event.type}.ics`),
      }, 'Apple or Outlook')));
  menu.addEventListener('focusout', (e) => { if (!menu.contains(e.relatedTarget)) menu.open = false; });
  return menu;
}
