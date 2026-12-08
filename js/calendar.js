// ============================================
// SSPP Calendar page
//
// Pulls events from two Google Calendars:
//   1. MAIN_CALENDAR_ID    — routine services, all events shown in month grid
//   2. FEATURED_CALENDAR_ID — Events, fundraisers, special services.
//                             Powers the "Featured" card + "Coming Up" sidebar.
//
// SETUP REQUIRED before this works — see CALENDAR-SETUP.md
// ============================================



// Pill / legend colors per category — pulled from your list
const CATEGORY_COLORS = {
  liturgical: '#6B7280',       // slate gray — recedes; routine/high-volume
  youth: '#2E7D32',            // green — unchanged
  featured: '#2563A8',         // strong blue — your most attention-grabbing category
  philanthropy: '#7B3F98',     // purple — unchanged
  agape: '#C96A23',            // orange — unchanged
  adult_faith: '#B0405A',      // rose/burgundy
  adult_activities: '#1C8C8C', // teal
  support_groups: '#6B5B95',   // muted violet
  ministries: '#8C6E1F',       // bronze
  athletics: '#0C447C',        // deep blue — freed up now that liturgical/adult_faith moved off blue
  metropolis_events: '#5C4423',// brown — unchanged
  other: '#9CA3AF',            // light gray fallback — distinct from liturgical's slate
};

// const MONTHS_AHEAD = 3;
const COMING_UP_COUNT = 3;

const ACTION_LABELS = {
  INFO: { label: 'More Info', icon: 'ti-info-circle' },
  SIGNUP: { label: 'Sign Up', icon: 'ti-clipboard-check' },
  PAYMENT: { label: 'Make a Payment', icon: 'ti-credit-card' },
  RSVP: { label: 'RSVP', icon: 'ti-calendar-check' },
};

// ============================================
// State
// ============================================
let allEvents = [];
let activeFilter = 'all';
// Optional narrower filter from the URL (?tag=church_school,church_school_events),
// set by ministry pages; cleared when a filter chip is clicked.
let activeTags = null;

function getFilteredEvents() {
  if (activeTags) return allEvents.filter((e) => e.tags.some((t) => activeTags.includes(t)));
  return activeFilter === 'all'
    ? allEvents.filter((e) => !e.title.trim().startsWith('+'))
    : allEvents.filter((e) => e.category === activeFilter);
}
let viewMode = 'month'; // 'month' | 'week' | 'day'

// Anchor date used to derive the visible month (1st of month), the
// visible week (Sun–Sat containing this date), or the visible day.
let anchorDate = new Date();
anchorDate.setHours(0, 0, 0, 0);

// ============================================
// Fetch helpers
// ============================================
function buildEventsUrl(calendarId, timeMin, timeMax) {
  const base = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`;
  const params = new URLSearchParams({
    key: GOOGLE_API_KEY,
    singleEvents: 'true',
    orderBy: 'startTime',
    timeMin: timeMin.toISOString(),
    timeMax: timeMax.toISOString(),
    maxResults: '250',
  });
  return `${base}?${params.toString()}`;
}

async function fetchCalendar(calendarConfig) {
  const timeMin = new Date();
  timeMin.setMonth(timeMin.getMonth() - 1);
  const timeMax = new Date();
  timeMax.setMonth(timeMax.getMonth() + MONTHS_AHEAD);

  const url = buildEventsUrl(calendarConfig.id, timeMin, timeMax);
  const res = await fetch(url);

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const message = body?.error?.message || `HTTP ${res.status}`;
    throw new Error(`${CATEGORY_LABELS[calendarConfig.category] || calendarConfig.category}: ${message}`);
  }

  const data = await res.json();
  return (data.items || []).map((raw) => normalizeEvent(raw, calendarConfig));
}

function parseGoogleDate(dateStr, isAllDay) {
  if (!dateStr) return null;
  if (isAllDay) {
    // "2026-06-14" — parse as LOCAL midnight, not UTC, to avoid off-by-one-day bugs
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  return new Date(dateStr);
}

function normalizeEvent(raw, calendarConfig) {
  const isAllDay = !raw.start?.dateTime;
  const startRaw = raw.start?.dateTime || raw.start?.date;
  const endRaw = raw.end?.dateTime || raw.end?.date;

  // Google's all-day "end" date is exclusive (the day AFTER the event ends),
  // so subtract one day to get the actual last day of the event.
  let end = parseGoogleDate(endRaw, isAllDay);
  if (isAllDay && end) {
    end = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 1);
  }

  return {
    id: raw.id,
    title: raw.summary || 'Untitled event',
    description: raw.description || '',
    location: raw.location || '',
    start: parseGoogleDate(startRaw, isAllDay),
    end,
    isAllDay,
    category: calendarConfig.category,
    tags: calendarConfig.tags || [],
    isFeaturedCalendar: calendarConfig.featured,
    htmlLink: raw.htmlLink || '#',
  };
}

async function initCalendarPage() {
  const statusEl = document.getElementById('calStatus');

  if (GOOGLE_API_KEY === 'YOUR_API_KEY_HERE' || GOOGLE_API_KEY === 'PASTE_YOUR_KEY_HERE') {
    renderSetupNotice();
    return;
  }

  // Hidden calendars (e.g. the Coffee Fellowship hosting schedule) stay off this page
  const visibleCalendars = CALENDARS.filter((c) => !c.hidden);
  const unconfigured = visibleCalendars.filter((c) => c.id.startsWith('YOUR_'));
  if (unconfigured.length > 0) {
    renderSetupNotice(`Missing calendar ID for: ${unconfigured.map((c) => CATEGORY_LABELS[c.category]).join(', ')}`);
    return;
  }

  try {
    const results = await Promise.all(visibleCalendars.map(fetchCalendar));
    allEvents = results.flat();
  
    renderFeaturedEvent();
    renderComingUp();
    renderMonthGrid();
  
    if (statusEl) statusEl.remove();
  } catch (err) {
    renderError(err.message);
  }
}

function renderSetupNotice(extra) {
  const statusEl = document.getElementById('calStatus');
  if (!statusEl) return;
  statusEl.className = 'cal-status is-error';
  statusEl.innerHTML = `
    <i class="ti ti-alert-triangle" aria-hidden="true"></i>
    <span>Calendar not connected yet. Add your Google API key and calendar IDs in <code>js/calendar.js</code> to go live.${extra ? ' ' + escapeHtml(extra) : ''}</span>
  `;
}

function renderError(message) {
  const statusEl = document.getElementById('calStatus');
  if (!statusEl) return;
  statusEl.className = 'cal-status is-error';
  statusEl.innerHTML = `
    <i class="ti ti-alert-triangle" aria-hidden="true"></i>
    <span>Could not load the calendar (${escapeHtml(message)}). Double-check the API key and calendar IDs are correct and all calendars are public.</span>
  `;
}

// ============================================
// Featured event + Coming up — from any calendar flagged featured: true
// ============================================
function getFeaturedEvents() {
  return allEvents
    .filter((e) => e.isFeaturedCalendar && e.start && e.start.getTime() >= Date.now() - 86400000)
    .sort((a, b) => a.start - b.start);
}

// Shows up to 2 featured events side by side as compact cards.
const FEATURED_SLOT_COUNT = 2;

function renderFeaturedEvent() {
  const container = document.getElementById('featuredEventSlot');
  if (!container) return;

  const upcoming = getFeaturedEvents().slice(0, FEATURED_SLOT_COUNT);
  if (upcoming.length === 0) {
    container.innerHTML = '';
    return;
  }

  container.innerHTML = `
    <div class="featured-events-grid ${upcoming.length === 1 ? 'is-single' : ''}">
      ${upcoming.map((ev) => {
        const { cleanText, imageUrl } = parseEventActions(ev.description);
        const pricePill = getEventPricePill(ev.description);
        return `
          <article class="featured-event-compact" data-event-id="${escapeHtml(ev.id)}">
            ${imageUrl ? `<div class="fe-thumb-wrap"><img class="fe-thumb" src="${escapeHtml(imageUrl)}" alt="" loading="lazy"></div>` : ''}
            <div class="fe-content">
              <div class="fe-top">
                <h2 class="featured-event-title">${escapeHtml(ev.title)}</h2>
              </div>
              <span class="fe-date">${formatDateRangeShort(ev.start, ev.end)}</span>
              ${cleanText ? `<p class="featured-event-desc">${escapeHtml(truncate(cleanText, 120))}</p>` : ''}
              <div class="featured-event-meta">
                <span><i class="ti ti-clock" aria-hidden="true"></i> ${formatTimeRange(ev.start, ev.end, ev.isAllDay)}</span>
                ${ev.location ? `<span><i class="ti ti-map-pin" aria-hidden="true"></i> ${escapeHtml(ev.location)}</span>` : ''}
                ${pricePill ? `<span><i class="ti ti-tag" aria-hidden="true"></i> ${escapeHtml(pricePill)}</span>` : ''}
              </div>
            </div>
          </article>
        `;
      }).join('')}
    </div>
  `;

  container.querySelectorAll('.featured-event-compact').forEach((card) => {
    card.addEventListener('click', () => {
      const id = card.dataset.eventId;
      const event = upcoming.find((e) => e.id === id);
      if (event) openEventModal(event);
    });
  });
}

function renderComingUp() {
  const container = document.getElementById('comingUpSlot');
  if (!container) return;

  const upcoming = getFeaturedEvents().slice(FEATURED_SLOT_COUNT, FEATURED_SLOT_COUNT + COMING_UP_COUNT);

  if (upcoming.length === 0) {
    container.innerHTML = `<p style="font-size:0.8rem;color:var(--mt);">No other featured events scheduled yet.</p>`;
    return;
  }

  container.innerHTML = upcoming.map((ev, i) => {
    const { imageUrl } = parseEventActions(ev.description);
    return `
      <div class="up-event" data-up-index="${i}">
        <div class="up-event-img" ${imageUrl ? `style="background-image:url('${escapeHtml(imageUrl)}');"` : ''}>
          ${imageUrl ? '' : '<i class="ti ti-calendar-event" aria-hidden="true"></i>'}
        </div>
        <div>
          <div class="up-event-date">${formatShortDate(ev.start)}</div>
          <div class="up-event-title">${escapeHtml(ev.title)}</div>
          <div class="up-event-meta">${formatTimeRange(ev.start, ev.end, ev.isAllDay)}</div>
        </div>
      </div>
    `;
  }).join('');

  container.querySelectorAll('.up-event').forEach((el) => {
    el.addEventListener('click', () => {
      const idx = parseInt(el.dataset.upIndex, 10);
      openEventModal(upcoming[idx]);
    });
  });
}

// ============================================
// Calendar grid — Month, Week, or Day view, filterable by category
// ============================================
function startOfWeek(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - d.getDay()); // back up to Sunday
  return d;
}

function getVisibleCells() {
  if (viewMode === 'week') {
    const weekStart = startOfWeek(anchorDate);
    const cells = [];
    for (let i = 0; i < 7; i++) {
      const date = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + i);
      cells.push({ day: date.getDate(), otherMonth: false, date });
    }
    return cells;
  }

  const year = anchorDate.getFullYear();
  const month = anchorDate.getMonth();
  const firstOfMonth = new Date(year, month, 1);
  const startDow = firstOfMonth.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();

  const cells = [];
  for (let i = startDow - 1; i >= 0; i--) {
    cells.push({ day: daysInPrevMonth - i, otherMonth: true, date: new Date(year, month - 1, daysInPrevMonth - i) });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ day: d, otherMonth: false, date: new Date(year, month, d) });
  }
  let trailing = 1;
  while (cells.length % 7 !== 0) {
    cells.push({ day: trailing, otherMonth: true, date: new Date(year, month + 1, trailing) });
    trailing++;
  }
  return cells;
}

function updateCalendarLabel() {
  const label = document.getElementById('calMonthLabel');
  if (!label) return;

  if (viewMode === 'day') {
    label.textContent = anchorDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  } else if (viewMode === 'week') {
    const weekStart = startOfWeek(anchorDate);
    const weekEnd = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + 6);
    const sameMonth = weekStart.getMonth() === weekEnd.getMonth();
    const startStr = weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const endStr = weekEnd.toLocaleDateString('en-US', sameMonth ? { day: 'numeric', year: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' });
    label.textContent = `${startStr} – ${endStr}`;
  } else {
    label.textContent = anchorDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }
}

function renderMonthGrid() {
  const grid = document.getElementById('dayGrid');
  const dowRow = document.getElementById('dowRow');
  const dayList = document.getElementById('dayList');
  if (!grid) return;

  updateCalendarLabel();

  if (viewMode === 'day') {
    if (dowRow) dowRow.style.display = 'none';
    grid.style.display = 'none';
    if (dayList) dayList.style.display = 'block';
    renderDayView();
    return;
  }

  if (dowRow) dowRow.style.display = '';
  grid.style.display = '';
  if (dayList) dayList.style.display = 'none';

  grid.classList.toggle('view-week', viewMode === 'week');
  grid.classList.toggle('view-month', viewMode === 'month');

  const cells = getVisibleCells();
  const today = new Date();
  const filtered = getFilteredEvents();

  // Week view has a lot more vertical room per day, so show more pills.
  const MAX_VISIBLE = viewMode === 'week' ? 8 : 3;

  grid.innerHTML = cells.map((cell) => {
   const dayEvents = filtered
      .filter((e) => eventCoversDay(e, cell.date))
      .sort((a, b) => (a.isAllDay === b.isAllDay ? a.start - b.start : a.isAllDay ? -1 : 1));
    const isToday = isSameDay(cell.date, today);

    const visibleEvents = dayEvents.slice(0, MAX_VISIBLE);
    const extraCount = dayEvents.length - visibleEvents.length;
    const dateKey = cell.date.toISOString();

    return `
      <div class="day-cell ${cell.otherMonth ? 'other-month' : ''} ${isToday ? 'today' : ''}">
        <div class="day-num">${viewMode === 'week' ? cell.date.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' }) : cell.day}</div>
        ${visibleEvents.map((e) => {
          const timeLabel = formatPillTime(e.start, e.isAllDay);
          const subParts = [timeLabel, (e.location && !isUrl(e.location)) ? e.location : null].filter(Boolean);
          const fullTitle = `${timeLabel ? timeLabel + ' · ' : ''}${e.title}`;
          return `
              <div class="ev-pill" data-event-id="${escapeHtml(e.id)}" title="${escapeHtml(fullTitle)}" style="background:${categoryBg(e.category)};">
              <div class="ev-pill-title">${escapeHtml(e.title)}</div>
              ${subParts.length ? `<div class="ev-pill-sub">${escapeHtml(subParts.join(' · '))}</div>` : ''}
            </div>
          `;
        }).join('')}
        ${extraCount > 0 ? `<div class="day-more" data-date="${dateKey}">+${extraCount} more</div>` : ''}
      </div>
    `;
  }).join('');

  grid.querySelectorAll('.ev-pill').forEach((pillEl) => {
    pillEl.addEventListener('click', () => {
      const id = pillEl.dataset.eventId;
      const event = allEvents.find((e) => e.id === id);
      if (event) openEventModal(event);
    });
  });

  grid.querySelectorAll('.day-more').forEach((moreEl) => {
    moreEl.addEventListener('click', () => {
      const date = new Date(moreEl.dataset.date);
      anchorDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
      setViewMode('day');
    });
  });
}

function renderDayView() {
  const dayList = document.getElementById('dayList');
  if (!dayList) return;

  const filtered = getFilteredEvents();

  const dayEvents = filtered
    .filter((e) => eventCoversDay(e, anchorDate))
    .sort((a, b) => (a.isAllDay === b.isAllDay ? a.start - b.start : a.isAllDay ? -1 : 1));

  if (dayEvents.length === 0) {
    dayList.innerHTML = `<p style="padding:1.5rem; font-size:0.85rem; color:var(--mt); text-align:center;">No events scheduled for this day.</p>`;
    return;
  }

  dayList.innerHTML = `
    <div class="day-list-inner">
      ${dayEvents.map((e) => {
        const subParts = [
          formatTimeRange(e.start, e.end, e.isAllDay),
          (e.location && !isUrl(e.location)) ? e.location : null,
        ].filter(Boolean);
        return `
          <div class="day-list-item" data-event-id="${escapeHtml(e.id)}" style="background:${categoryBg(e.category)}; color:${categoryText(e.category)};">
            <div class="day-list-item-title">${escapeHtml(e.title)}</div>
            ${subParts.length ? `<div class="day-list-item-sub">${escapeHtml(subParts.join(' · '))}</div>` : ''}
          </div>
        `;
      }).join('')}
    </div>
  `;

  dayList.querySelectorAll('.day-list-item').forEach((el) => {
    el.addEventListener('click', () => {
      const id = el.dataset.eventId;
      const event = allEvents.find((e) => e.id === id);
      if (event) openEventModal(event);
    });
  });
}

function setViewMode(mode) {
  viewMode = mode;
  document.querySelectorAll('.cal-view-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.view === mode);
  });
  renderMonthGrid();
}

// Multi-day events (like a 3-day festival) need to show on every day they
// span, not just the start day.
function eventCoversDay(event, date) {
  if (!event.start) return false;
  const end = event.end || event.start;
  const dayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const dayEnd = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
  return event.start <= dayEnd && end >= dayStart;
}

// Lighten a hex color for pill backgrounds, keep the base color for text
function categoryBg(category) {
  const hex = CATEGORY_COLORS[category] || CATEGORY_COLORS.other;
  return hexToRgba(hex, 0.14);
}

function categoryText(category) {
  return CATEGORY_COLORS[category] || CATEGORY_COLORS.other;
}

function hexToRgba(hex, alpha) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// ============================================
// Event detail modal
// ============================================

function isUrl(str) {
  return /^https?:\/\//i.test((str || '').trim());
}

function getMeetingLinkLabel(url) {
  if (/zoom\.us/i.test(url)) return 'Join Zoom';
  if (/meet\.google\.com/i.test(url)) return 'Join Google Meet';
  if (/teams\.microsoft\.com/i.test(url)) return 'Join Teams Meeting';
  return 'Join Meeting Link';
}

// Accepts either a Drive "share" link or a real image URL, and always
// returns a working direct-image link. Anything that isn't a Drive
// share link (a plain image URL, a different host, etc.) passes through
// unchanged.
function normalizeImageUrl(url) {
  const driveMatch = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (driveMatch) {
    return `https://drive.google.com/thumbnail?id=${driveMatch[1]}&sz=w1000`;
  }
  return url;
}

function parseEventActions(description) {
  if (!description) return { cleanText: '', actions: [], imageUrl: '' };

  // Google Calendar's description field is often HTML, not plain text:
  // line breaks come through as <br>/<div> tags, and pasted URLs get
  // auto-wrapped in <a href="...">...</a>. Normalize before line-splitting.
  let normalized = description
    // Turn "IMAGE: <a href="URL">anything</a>" into "IMAGE: URL"
    .replace(/<a\s+[^>]*href="([^"]+)"[^>]*>.*?<\/a>/gi, '$1')
    // Line-break tags -> real newlines
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div)>/gi, '\n')
    // Strip any remaining tags
    .replace(/<[^>]+>/g, '')
    // Decode the handful of entities Calendar commonly inserts
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');

  const lines = normalized.split('\n');
  const actions = [];
  const textLines = [];
  let imageUrl = '';

  lines.forEach((line) => {
    const imageMatch = line.match(/^\s*IMAGE\s*:\s*(\S+)/i);
    const actionMatch = line.match(/^\s*(INFO|SIGNUP|PAYMENT|RSVP)\s*:\s*(.+)/i);

    if (imageMatch) {
      imageUrl = normalizeImageUrl(imageMatch[1]);
    } else if (actionMatch) {
      const key = actionMatch[1].toUpperCase();
      const rawValue = actionMatch[2].trim();
      const pipeIndex = rawValue.indexOf('|');

      let label = ACTION_LABELS[key]?.label;
      let url = rawValue;
      let paymentItemKey = null;

      if (pipeIndex !== -1) {
        label = rawValue.slice(0, pipeIndex).trim();
        url = rawValue.slice(pipeIndex + 1).trim();
      }

      if (key === 'PAYMENT') {
        paymentItemKey = url; // the raw value IS the payment-data.js key
        url = `payment.html?item=${encodeURIComponent(paymentItemKey)}`;
      }

      if (ACTION_LABELS[key]) {
        actions.push({ key, url, icon: ACTION_LABELS[key].icon, label, paymentItemKey });
      }
    } else if (line.trim()) {
      textLines.push(line);
    }
  });

  return { cleanText: textLines.join(' ').trim(), actions, imageUrl };
}

function getEventPricePill(description) {
  const { actions } = parseEventActions(description);
  const paymentAction = actions.find((a) => a.key === 'PAYMENT');
  if (!paymentAction || !paymentAction.paymentItemKey) return '';
  return getPaymentPriceLabel(paymentAction.paymentItemKey);
}

function openEventModal(event) {
  const overlay = document.getElementById('eventModalOverlay');
  const categoryEl = document.getElementById('eventModalCategory');
  const titleEl = document.getElementById('eventModalTitle');
  const metaEl = document.getElementById('eventModalMeta');
  const descEl = document.getElementById('eventModalDesc');
  const actionsEl = document.getElementById('eventModalActions');

  const { cleanText, actions, imageUrl } = parseEventActions(event.description);
  const pricePill = getEventPricePill(event.description);
  const locationIsUrl = event.location && isUrl(event.location);

  const existingImg = document.getElementById('eventModalImage');
  if (existingImg) existingImg.remove();
  if (imageUrl) {
    const img = document.createElement('img');
    img.id = 'eventModalImage';
    img.className = 'event-modal-image';
    img.src = imageUrl;
    img.alt = '';
    document.querySelector('.event-modal').appendChild(img);
  }

  categoryEl.textContent = CATEGORY_LABELS[event.category] || 'Event';
  categoryEl.style.background = hexToRgba(categoryText(event.category), 0.14);
  categoryEl.style.color = categoryText(event.category);
  titleEl.textContent = event.title;

  metaEl.innerHTML = `
    <div class="event-modal-meta-row">
      <i class="ti ti-calendar" aria-hidden="true"></i>
      <span>${formatDateRange(event.start, event.end, event.isAllDay)}</span>
    </div>
    <div class="event-modal-meta-row">
      <i class="ti ti-clock" aria-hidden="true"></i>
      <span>${formatTimeRange(event.start, event.end, event.isAllDay)}</span>
    </div>
    ${event.location && !locationIsUrl ? `
      <div class="event-modal-meta-row">
        <i class="ti ti-map-pin" aria-hidden="true"></i>
        <span>${escapeHtml(event.location)}</span>
      </div>
    ` : ''}
    ${pricePill ? `
      <div class="event-modal-meta-row">
        <i class="ti ti-tag" aria-hidden="true"></i>
        <span>${escapeHtml(pricePill)}</span>
      </div>
    ` : ''}
  `;

  descEl.textContent = cleanText;
  descEl.style.display = cleanText ? 'block' : 'none';

  const combinedActions = locationIsUrl
    ? [{ url: event.location, icon: 'ti-video', label: getMeetingLinkLabel(event.location) }, ...actions]
    : actions;

  actionsEl.innerHTML = combinedActions.map((action, i) => `
    <a href="${escapeHtml(action.url)}" target="_blank" rel="noopener noreferrer"
       class="event-modal-btn ${i === 0 ? '' : 'secondary'}">
      <i class="ti ${action.icon}" aria-hidden="true"></i> ${action.label}
    </a>
  `).join('');

  overlay.classList.add('is-open');
  trapModalFocus(overlay);
}

function closeEventModal() {
  document.getElementById('eventModalOverlay').classList.remove('is-open');
  releaseModalFocus();
}

function initEventModal() {
  const overlay = document.getElementById('eventModalOverlay');
  const closeBtn = document.getElementById('eventModalClose');

  closeBtn.addEventListener('click', closeEventModal);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeEventModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeEventModal();
  });
}

// ============================================
// Filter chips
// ============================================
function initFilterChips() {
  const chips = document.querySelectorAll('.filter-chip');
  chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      chips.forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      activeFilter = chip.dataset.filter;
      activeTags = null;
      renderMonthGrid();
    });
  });

  // If opened with ?category=youth (e.g. from a "View Calendar" button),
  // pre-select that chip.
  const params = new URLSearchParams(window.location.search);
  const requestedCategory = params.get('category');
  if (requestedCategory) {
    const matchingChip = document.querySelector(`.filter-chip[data-filter="${requestedCategory}"]`);
    if (matchingChip) {
      chips.forEach((c) => c.classList.remove('active'));
      matchingChip.classList.add('active');
      activeFilter = requestedCategory;
    }
  }
  const requestedTags = params.get('tag');
  if (requestedTags) activeTags = requestedTags.split(',').filter(Boolean);
}

// ============================================
// Month/week/day navigation
// ============================================
function initMonthNav() {
  const prevBtn = document.getElementById('calPrevMonth');
  const nextBtn = document.getElementById('calNextMonth');
  const todayBtn = document.getElementById('calTodayBtn');

  if (prevBtn) prevBtn.addEventListener('click', () => {
    if (viewMode === 'day') {
      anchorDate.setDate(anchorDate.getDate() - 1);
    } else if (viewMode === 'week') {
      anchorDate.setDate(anchorDate.getDate() - 7);
    } else {
      anchorDate.setMonth(anchorDate.getMonth() - 1);
    }
    renderMonthGrid();
  });

  if (nextBtn) nextBtn.addEventListener('click', () => {
    if (viewMode === 'day') {
      anchorDate.setDate(anchorDate.getDate() + 1);
    } else if (viewMode === 'week') {
      anchorDate.setDate(anchorDate.getDate() + 7);
    } else {
      anchorDate.setMonth(anchorDate.getMonth() + 1);
    }
    renderMonthGrid();
  });

  if (todayBtn) todayBtn.addEventListener('click', () => {
    anchorDate = new Date();
    anchorDate.setHours(0, 0, 0, 0);
    renderMonthGrid();
  });
}

// ============================================
// Month / Week / Day view toggle
// ============================================
function initViewToggle() {
  const buttons = document.querySelectorAll('.cal-view-btn');
  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.view === viewMode) return;
      setViewMode(btn.dataset.view);
    });
  });
}

// ============================================
// Formatting helpers
// ============================================
function isSameDay(a, b) {
  return a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
}

function formatShortDate(date) {
  if (!date) return '';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase();
}

function formatPillTime(date, isAllDay) {
  if (!date || isAllDay) return '';
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
    .replace(':00', '')
    .replace(' ', '');
}

function formatDateRange(start, end, isAllDay) {
  if (!start) return '';
  const startStr = start.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  if (!end || isSameDay(start, end)) return startStr;
  const endStr = end.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  return `${startStr} – ${endStr}`;
}

// Same as formatDateRange, but no year — used on the featured cards
// where space is tight and the year is implied (current season).
function formatDateRangeShort(start, end) {
  if (!start) return '';
  const startStr = start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  if (!end || isSameDay(start, end)) return startStr;
  const endStr = end.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return `${startStr} – ${endStr}`;
}

function formatTimeRange(start, end, isAllDay) {
  if (!start) return '';
  if (isAllDay) return 'All day';
  const opts = { hour: 'numeric', minute: '2-digit' };
  const startStr = start.toLocaleTimeString('en-US', opts);
  if (!end) return startStr;
  const endStr = end.toLocaleTimeString('en-US', opts);
  return `${startStr} – ${endStr}`;
}

function truncate(str, max) {
  return str.length > max ? str.slice(0, max - 1) + '…' : str;
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// ============================================
// Boot
// ============================================
document.addEventListener('DOMContentLoaded', () => {
  initFilterChips();
  initMonthNav();
  initViewToggle();
  initEventModal();
  initCalendarPage();
});
