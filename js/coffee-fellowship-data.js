// ============================================
// Coffee Fellowship (ministries/coffee-fellowship.html)
//
// HOSTING SCHEDULE: comes from the Coffee Fellowship hosting Google Calendar
// (see js/calendar-config.js, tag 'coffee_hosts'). The page shows only the
// date, the host's name, and what they're celebrating; nothing else in the
// event (emails, phone numbers, links, notes) is shown. How Carolyn fills it in:
//   - Hosted Sunday: an event on that Sunday with the host in the event
//     DESCRIPTION, e.g. "Host: Maria Kallas" (or "Hosted by …", "Name: …",
//     or just the name on the first line). If the description has no name,
//     the event title is used instead (unless it's generic, like "Coffee Hour").
//   - Celebration (optional): a line in the description such as
//     "In honor of our 50th anniversary", "In memory of …", "Celebrating …",
//     or "Occasion: …"; a line mentioning an anniversary, birthday, name day,
//     etc. also counts.
//   - No coffee hour that Sunday (e.g. Pascha, Greek Fest weekend): an event
//     titled "No coffee hour" (any capitalization).
//   - Any Sunday with no event shows as Available.
// The page always shows names as first name + last initial ("Maria Kallas"
// shows as "Maria K."), whatever is typed in the calendar; family names
// ("The Papadopoulos Family") show as typed. An event with no readable
// name shows as "Reserved".
// ============================================

// Support teams help each Sunday's host. Names are always written as
// first name + last initial, e.g. 'Maria K.'.
const COFFEE_TEAMS = [
  { name: 'Team 1', members: ['TBD'] },
  { name: 'Team 2', members: ['TBD'] },
  { name: 'Team 3', members: ['TBD'] },
  { name: 'Team 4', members: ['TBD'] },
  { name: 'Team 5', members: ['TBD'] },
];

// The first Sunday Team 1 serves, as 'YYYY-MM-DD'. Teams rotate in order
// (1, 2, 3, 4, 5, 1, …) each Sunday that has a coffee hour; "No coffee hour"
// Sundays don't use a team. Until this is a real date, no team is shown.
const ROTATION_START = 'TBD-YYYY-MM-DD';

// "Coffee Fellowship with the Saints": once each season we celebrate everyone
// whose name day falls in those three months. The page shows the next
// upcoming one. Example:
//   { date: '2027-01-17', season: 'Winter', names: 'December, January & February name days' },
const SAINTS_EVENTS = [
];

// Carolyn's email: the Coffee Fellowship contact in js/ministries-data.js
// (load that file first), so it only needs updating in one place.
const CAROLYN_EMAIL = (function () {
  const fallback = 'fellowship@ssppglenview.org';
  if (typeof MINISTRY_CATEGORIES === 'undefined') return fallback;
  for (const cat of MINISTRY_CATEGORIES) {
    const m = cat.ministries.find((x) => x.name === 'Coffee Fellowship');
    if (m && m.contact && m.contact.email) return m.contact.email;
  }
  return fallback;
})();
