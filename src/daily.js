// "Reto del día": one exercise per calendar day, the same for everyone, plus a
// streak and a shareable result (the Wordle loop: people post their result,
// their followers try it). No backend: the day picks the exercise.

import { CHALLENGES } from './data/challenges.js';
import { SCENARIOS } from './data/scenarios.js';

const EPOCH = Date.UTC(2026, 10, 30); // Reto #1 = 30 Nov 2026 (launch day)

export function dayKey(d = new Date()) {
  // Local calendar day, so "today" flips at the viewer's midnight.
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function dayNumber(key) {
  const [y, m, d] = key.split('-').map(Number);
  return Math.floor((Date.UTC(y, m - 1, d) - EPOCH) / 86400000) + 1;
}

// Fixed shuffle of every SQL challenge and terminal scenario (seeded, so all
// viewers get the same order).
function seeded(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const POOL = (() => {
  const items = [
    ...CHALLENGES.map((c) => ({ kind: 'sql', id: c.id, title: c.title })),
    ...SCENARIOS.map((s) => ({ kind: 'term', id: s.id, title: s.title })),
  ];
  const rnd = seeded(47);
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
})();

export function today(key = dayKey()) {
  const n = Math.max(1, dayNumber(key));
  return { ...POOL[(n - 1) % POOL.length], n, key };
}

export function isDaily(kind, id, key = dayKey()) {
  const d = today(key);
  return d.kind === kind && d.id === id;
}

export function streak(daily, key = dayKey()) {
  // Consecutive solved days ending today, or yesterday if today is still open.
  const solved = (k) => daily?.[k]?.solved;
  const d = new Date(`${key}T12:00:00`);
  if (!solved(key)) d.setDate(d.getDate() - 1);
  let n = 0;
  while (solved(dayKey(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export function squares(tries) {
  // Wordle-style: a red square per failed attempt, green for the solve (max 8 shown).
  const fails = Math.min(Math.max(tries - 1, 0), 7);
  return '🟥'.repeat(fails) + '🟩';
}
