// Fetches the latest published posts and upcoming events from selected Circle
// spaces and writes posts.json for the app's Home and Community tabs.
// Only titles, dates, space names and links are written: this file is public
// once deployed. Never write post bodies, author or host names, emails or
// event locations, and never add head-office-only spaces.
import { writeFile } from 'node:fs/promises';

const OUT = process.argv[2] || 'posts.json';
const TOKEN = process.env.CIRCLE_API_TOKEN;
const API = 'https://app.circle.so/api/admin/v2';

const HOME_LIMIT = 5;    // Home tab: latest posts across both spaces
const SPACE_LIMIT = 5;   // Community tab: latest posts per space
const EVENT_LIMIT = 6;   // Community tab: next upcoming events

// Space IDs from Circle
const SPACES = { updates: 2038147, community: 2039046 };   // Updates, Community Feed
const EVENTS_SPACE_ID = 2038148;                           // Events

async function get(path) {
  const res = await fetch(API + path, { headers: { Authorization: `Bearer ${TOKEN}` } });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status} ${await res.text()}`);
  return res.json();
}

async function fetchSpace(id) {
  const data = await get(`/posts?space_id=${id}&status=published&sort=latest&per_page=${SPACE_LIMIT}`);
  return (data.records || []).map(p => ({
    title: p.name,
    url: p.url,
    space: p.space_name,
    space_slug: p.space_slug,
    published_at: p.published_at,
  }));
}

// Upcoming events, soonest first. The whole space is read (latest start dates
// first) and filtered here, so this doesn't depend on Circle's date filters.
async function fetchEvents() {
  let data;
  try {
    data = await get(`/events?space_id=${EVENTS_SPACE_ID}&sort=start_date_desc&per_page=100`);
  } catch (e) {
    console.warn(`${e.message} — retrying events without a sort order`);
    data = await get(`/events?space_id=${EVENTS_SPACE_ID}&per_page=100`);
  }
  const now = Date.now();
  return (data.records || [])
    .filter(e => e.name && e.url && e.starts_at && (!e.status || e.status === 'published'))
    .filter(e => new Date(e.ends_at || e.starts_at).getTime() >= now)
    .sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at))
    .slice(0, EVENT_LIMIT)
    .map(e => ({
      title: e.name.trim(),
      url: e.url,
      space: (e.space && e.space.name) || 'Events',
      space_slug: (e.space && e.space.slug) || 'events',
      starts_at: e.starts_at,
      ends_at: e.ends_at || e.starts_at,
    }));
}

const lists = { updates: [], community: [] };
let events = [];
let ok = true;
if (!TOKEN) {
  console.warn('CIRCLE_API_TOKEN is not set — writing empty lists.');
  ok = false;
} else {
  for (const [key, id] of Object.entries(SPACES)) {
    try { lists[key] = await fetchSpace(id); }
    catch (e) { ok = false; console.warn(e.message); }
  }
  try { events = await fetchEvents(); }
  catch (e) { ok = false; console.warn(e.message); }
}

// Home shows the newest few across both spaces
const posts = [...lists.updates, ...lists.community]
  .sort((a, b) => new Date(b.published_at) - new Date(a.published_at))
  .slice(0, HOME_LIMIT);

await writeFile(OUT, JSON.stringify(
  { updated: new Date().toISOString(), ok, posts, updates: lists.updates, community: lists.community, events }, null, 2));
console.log(`Wrote ${posts.length} posts (${lists.updates.length} updates, ${lists.community.length} community) ` +
  `and ${events.length} events to ${OUT}${ok ? '' : ' (with warnings)'}`);
