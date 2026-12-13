import { meta, heroes, areas, price, index, clamp } from './book.js';

const key = 'deadline.zombie.v1';

export function initial() {
  return {
    hero: 'ranger',
    balance: 0,
    upgrades: {},
    runs: 0,
    wins: 0,
    slain: 0,
    earned: 0,
    top: 0,
    best: 0,
    highest: 0,
    challenge: 0,
    history: [],
    prefs: { sound: true, fx: 74, music: 49, shake: true, numbers: true, reduce: false }
  };
}

const amount = (n, m = 1e9) => clamp(Number.isFinite(n) ? Math.floor(n) : 0, 0, m);
const heroId = k => Object.hasOwn(heroes, k) ? k : 'ranger';

function entry(x) {
  return {
    hero: heroId(x.hero),
    date: amount(x.date, 9e13),
    outcome: ['win', 'loss', 'back'].includes(x.outcome) ? x.outcome : 'back',
    area: amount(x.area, areas.length - 1),
    level: amount(x.level, 999),
    bosses: amount(x.bosses, areas.length),
    time: amount(x.time),
    kills: amount(x.kills),
    damage: amount(x.damage),
    best: amount(x.best),
    credits: amount(x.credits),
    difficulty: amount(x.difficulty, 3),
    skills: Object.fromEntries(Object.keys(index).filter(id => id !== 'tea' && amount(x.skills?.[id])).map(id => [id, amount(x.skills[id], 9)]))
  };
}

export function parse(raw, reduce = false) {
  const v = initial();
  v.prefs.shake = !reduce;
  v.prefs.reduce = reduce;
  try {
    const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!obj || typeof obj !== 'object') return v;
    v.hero = heroId(obj.hero);
    for (let id of ['balance', 'runs', 'wins', 'slain', 'earned', 'top', 'best']) v[id] = amount(obj[id]);
    v.highest = amount(obj.highest, 3);
    v.challenge = amount(obj.challenge, v.highest);
    for (const m of meta) v.upgrades[m.id] = amount(obj.upgrades?.[m.id], m.max);
    for (const k in v.prefs) {
      if (typeof v.prefs[k] === typeof obj.prefs?.[k]) {
        v.prefs[k] = typeof v.prefs[k] === 'number' ? amount(obj.prefs[k], 100) : obj.prefs[k];
      }
    }
    if (Array.isArray(obj.history)) v.history = obj.history.filter(x => x && typeof x === 'object').slice(0, 20).map(entry);
  } catch { /* 손상된 저장 데이터가 게임 실행을 막지 않도록 무시 */ }
  return v;
}

export function readProfile() {
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  try { return parse(localStorage.getItem(key), reduce); } catch { return parse(null, reduce); }
}

export function writeProfile(v) {
  try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch { return false; }
}

export function buy(v, id) {
  const m = meta.find(t => t.id === id);
  if (!m) return false;
  const lv = v.upgrades[id] || 0, cost = price(id, lv);
  if (lv >= m.max || v.balance < cost) return false;
  v.balance -= cost;
  v.upgrades[id] = lv + 1;
  return true;
}

export function deposit(v, credits) {
  v.balance += amount(credits);
  v.earned += amount(credits);
}

export function finish(v, snapshot, outcome) {
  v.runs++;
  v.slain += snapshot.kills;
  v.top = Math.max(v.top, snapshot.kills);
  v.best = Math.max(v.best, snapshot.best);
  if (outcome === 'win') {
    v.wins++;
    v.highest = Math.max(v.highest, Math.min(3, snapshot.difficulty + 1));
  }
  const s = entry({ ...snapshot, outcome, date: Date.now() });
  v.history.unshift(s);
  v.history.length = Math.min(v.history.length, 20);
  return s;
}
