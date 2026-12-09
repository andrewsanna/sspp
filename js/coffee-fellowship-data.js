// ============================================
// Coffee Fellowship (ministries/coffee-fellowship.html)
//
// HOSTING SCHEDULE: comes from the Coffee Fellowship hosting Google Calendar
// (see js/calendar-config.js, tag 'coffee_hosts'). The page shows only the
// date, the host's name, and what they're celebrating; nothing else in the
// event (emails, phone numbers, links, notes) is shown. How Carolyn fills it in:
//   - Hosted Sunday: an event on that Sunday whose DESCRIPTION says who is
//     hosting, written the usual way, e.g. "Church School to host",
//     "Maria and John Livaditis to host in honor of family", or "Today's
//     fellowship is being hosted by the Guletsky family in memory of …".
//     The page shows only the host ("Church School", "Maria and John
//     Livaditis", "Guletsky & Andreou families"); welcome lines, contacts,
//     emails, phone numbers and anything after "...." stay private.
//   - Celebration (optional): "in honor of …", "in memory of …",
//     "celebrating …" or "honoring …" in the same description.
//   - No coffee hour that Sunday (e.g. Pascha, Greek Fest weekend): an event
//     titled "No coffee hour" (any capitalization).
//   - Any Sunday with no event shows as Available.
// Names show exactly as typed (first and last name).
// ============================================

// Support teams help each Sunday's host. Write first and last names,
// e.g. 'Maria Kallas'.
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
