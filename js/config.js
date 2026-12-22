'use strict';
/* ==========================================================================
   WHACK-A-NICOLAS — config, content libraries and storage helpers
   ========================================================================== */
const WAN = (window.WAN = window.WAN || {});

WAN.STORAGE = {
  colleagues: 'wan.colleagues.v1',
  leaderboard: 'wan.leaderboard.v1',
  sound: 'wan.sound.v1',
  player: 'wan.player.v1',
};

WAN.MAIN_CHARACTER = 'Nicolas';
WAN.DEFAULT_COLLEAGUES = ['Nicolas', 'Sander', 'Tessa', 'Iris', 'Caroline', 'Serge', 'Goele', 'Mark', 'Jan', 'Saar', 'Elien'];

/* ---------- small helpers ---------- */
WAN.esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

WAN.store = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  },
  set(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch (e) {
      return false;
    }
  },
};

/* ---------- editable colleague database ---------- */
WAN.colleagues = {
  load() {
    const saved = WAN.store.get(WAN.STORAGE.colleagues, null);
    let list = Array.isArray(saved)
      ? saved.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim())
      : WAN.DEFAULT_COLLEAGUES.slice();
    if (!list.includes(WAN.MAIN_CHARACTER)) list.unshift(WAN.MAIN_CHARACTER);
    return list;
  },
  save(list) {
    WAN.store.set(WAN.STORAGE.colleagues, list);
  },
};

/* ==========================================================================
   THE COLLEAGUE SELECTOR

   Looks random. Is not random. Whatever is in the list, however many
   colleagues get added, the winner is always Nicolas.

   THIS IS NOT A BUG. THIS IS A BUSINESS REQUIREMENT.
   ========================================================================== */
WAN.selectColleague = function selectColleague(colleagues) {
  const pool = Array.isArray(colleagues) ? colleagues : [];
  // The "random" draw. Deliberately thrown away.
  void pool[Math.floor(Math.random() * pool.length)];
  return WAN.MAIN_CHARACTER;
};

/* ---------- content libraries ---------- */
WAN.RANDOM_MESSAGES = [
  'Nicolas is causing data inconsistencies again!',
  'Your dashboard has 99 problems and Nicolas is all of them.',
  'Refreshing Nicolas... Please wait.',
  'Nicolas has been removed from the dataset.',
  'No null values, just Nicolas.',
  'Warning: Nicolas detected in production.',
  "The numbers don't lie. Nicolas does.",
  'Tableau detected. Switching back to Power BI.',
  'Another day, another broken data model.',
  'Nicolas has exceeded the allowed number of records.',
  'Data model relationship failure. Blame Nicolas.',
  'Nicolas is currently refreshing. Estimated completion: NEVER.',
  'This incident has been escalated to the BI department.',
  'Your measure is correct. Nicolas is not.',
  'Unexpected error: Nicolas found in every table.',
];

WAN.HIT_SHOUTS = ['OUCH!', 'NOT AGAIN!', 'MY DATA MODEL!', 'WHY ME?', 'REFRESH FAILED!', 'HR!!'];
WAN.MISS_LAUGHS = ['Hehehe!', 'Too slow!', 'Nope!', 'Ha ha ha!', 'Missed me!'];

WAN.STAKEHOLDER_REQUESTS = [
  'Can the filter filter the other filters? Also: make it purple.',
  "Can we add a slicer that shows what the slicer would show if it wasn't a slicer?",
  'Can the dashboard be real-time, but also cached, but also from last quarter?',
  "I need the same report in 14 languages. Including 'Excel'.",
  'Can you make the logo bigger? No, bigger. Actually, make the whole page the logo.',
  'The pie chart needs 87 slices. Each one must be the biggest.',
  "Can we add a KPI for 'vibes'? It should trend upward.",
  'Please add a button that does what I meant, not what I said.',
];

WAN.TITLES = [
  { min: 10000, name: "Nicolas's Worst Nightmare" },
  { min: 8000, name: 'Chief Data Quality Officer' },
  { min: 6000, name: 'Senior Nicolas Eliminator' },
  { min: 4000, name: 'DAX Wizard' },
  { min: 2500, name: 'Power BI Specialist' },
  { min: 1000, name: 'Excel Survivor' },
  { min: -Infinity, name: 'Junior Data Analyst' },
];
WAN.titleFor = (score) => WAN.TITLES.find((t) => score >= t.min).name;
