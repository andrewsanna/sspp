// ============================================
// Coffee Fellowship (ministries/coffee-fellowship.html)
//
// HOSTING SCHEDULE: comes from the Coffee Fellowship hosting Google Calendar
// (see js/calendar-config.js, tag 'coffee_hosts'). How Carolyn fills it in:
//   - Hosted Sunday: add an event on that Sunday titled with the host's name,
//     e.g. "Maria Kallas" or "The Papadopoulos Family". Optional: put the
//     occasion on the FIRST line of the event description, e.g.
//     "In honor of our 50th anniversary".
//   - No coffee hour that Sunday (e.g. Pascha, Greek Fest weekend): add an
//     event titled "No coffee hour" (any capitalization).
//   - Any Sunday with no event shows as Available.
// The page always shows names as first name + last initial ("Maria Kallas"
// shows as "Maria K."), whatever is typed in the calendar.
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
