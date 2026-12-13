import { heroes, areas, layouts, phases, meta, enemies, artSkills, treasures, evolutions, fallback, clamp } from './book.js';

export const W = 1680, H = 1120, TAU = Math.PI * 2, TICK = 1 / 60;
const { cos, sin, atan2, hypot, floor, round, min, max, abs } = Math;
const sq = v => v * v, d2 = (a, b) => sq(b.x - a.x) + sq(b.y - a.y), dir = (a, b) => atan2(b.y - a.y, b.x - a.x);
const colorRed = '#ff3b30', colorGold = '#ffd166';

function confine(o, L) {
  const m = o.boss ? 42 : (o.r ? min(26, o.r) : 18);
  if (L.shape === 'circle') {
    const dx = o.x - L.cx, dy = o.y - L.cy;
    const dist = hypot(dx, dy);
    const maxR = L.r - m;
    if (dist > maxR && dist > 1e-4) {
      o.x = L.cx + (dx / dist) * maxR;
      o.y = L.cy + (dy / dist) * maxR;
    }
  } else if (L.shape === 'octagon') {
    let dx = clamp(o.x - L.cx, -(L.rx - m), L.rx - m);
    let dy = clamp(o.y - L.cy, -(L.ry - m), L.ry - m);
    const limit = L.cut - m * 1.414;
    const sum = abs(dx) + abs(dy);
    if (sum > limit) {
      const excess = (sum - limit) * 0.5;
      dx -= Math.sign(dx) * excess;
      dy -= Math.sign(dy) * excess;
    }
    o.x = L.cx + dx;
    o.y = L.cy + dy;
  } else if (L.loopX) {
    // 무한 가로 통로: X 좌표는 무제한, Y 좌표만 통로 벽으로 제한
    o.y = clamp(o.y, L.cy - L.ry + m, L.cy + L.ry - m);
  } else {
    // 길쭉한 대교 / 고속도로 / 항구 부두 / 주차장
    o.x = clamp(o.x, L.cx - L.rx + m, L.cx + L.rx - m);
    o.y = clamp(o.y, L.cy - L.ry + m, L.cy + L.ry - m);
  }
  // 부두 컨테이너 · 주차장 기둥 등 고체 장애물 충돌 밀어내기
  if (L.pillars) {
    for (const pl of L.pillars) {
      const hx = pl.w * 0.5 + m, hy = pl.h * 0.5 + m;
      const dx = o.x - pl.x, dy = o.y - pl.y;
      if (abs(dx) < hx && abs(dy) < hy) {
        if (hx - abs(dx) < hy - abs(dy)) o.x = pl.x + (dx >= 0 ? hx : -hx);
        else o.y = pl.y + (dy >= 0 ? hy : -hy);
      }
    }
  }
}

export function seedRandom(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 결정론적 60Hz 시뮬레이션 상태 (렌더러와 오디오는 난수 시퀀스에 영향을 주지 않음)
export class Run {
  constructor(heroId, upgrades = {}, seed = Date.now(), difficulty = 0, notify = () => {}) {
    this.seed = seed;
    this.rand = seedRandom(seed);
    this.flair = seedRandom(seed ^ 0x13602);
    this.heroId = heroId;
    this.hero = heroes[heroId];
    this.ranger = heroId === 'ranger';
    this.level = 1;
    this.xp = 0;
    this.skills = {};
    this.rerolls = 2;
    this.choices = [];
    this.mode = 'battle';
    this.notify = notify;
    this.credits = 0;
    this.creditUnits = 0;
    this.kills = 0;
    this.combo = 0;
    this.best = 0;
    this.comboTime = 0;
    this.elapsed = 0;
    this.bossKills = 0;
    this.damage = 0;
    this.uid = 0;
    this.difficulty = difficulty;
    this.mods = Object.fromEntries(meta.map(m => [m.id, m.step * clamp(upgrades[m.id] || 0, 0, m.max)]));
    const hp = this.hero.hp + this.mods.spirit;
    this.p = {
      x: W / 2, y: H / 2, dx: 0, dy: 0, face: 1, aim: 0, maxHp: hp, hp, ult: 28, immune: 0, hit: 0, walk: 0, moving: false,
      dash: 0, dashCD: 0, dashMax: 2.35 * (1 + this.mods.dash / 100), dashA: 0, dashHits: new Set(), haste: 0,
      cast: 0, attack: 0, step: 0, anim: 0, ward: false, revived: false, wardTimer: 0
    };
    this.dog = { x: W / 2 - 43, y: H / 2 + 18, face: 1, t: 0, leap: 0 };
    this.cool = { ice: 0, cat: 0, light: 0, knives: 0 };
    this.grid = Array.from({ length: 32 * 24 }, () => []);
    this.effects = [];
    this.shake = 0;
    this.freeze = 0;
    this.levelWait = 0;
    this.ultPulse = 0;
    this.startArea(0);
  }

  get need() { const n = this.level - 1; return floor(8 + n * 6 + n * n * 0.5 + n * n * n * 0.025); }
  get reach() { return this.hero.reach * (1 + (this.skills.arc || 0) * 0.18 + (this.skills.magnetCore ? 0.15 : 0) + (this.skills.overloadCell ? 0.12 : 0)); }
  get strength() { return this.hero.attack * (1 + (this.skills.sword || 0) * 0.2 + this.mods.power * 0.01 + (this.skills.sun ? 0.12 : 0) + (this.skills.scope ? 0.15 : 0) + (this.skills.apRounds ? 0.22 : 0) + (this.skills.k9Armor ? 0.16 : 0)); }
  get cadence() { return this.hero.cadence / (1 + this.mods.haste / 100 + 0.18 * (this.skills.speed || 0) + (this.p.haste > 0 ? 0.4 : 0) + (this.skills.booster ? 0.18 : 0) + (this.skills.cryoCore ? 0.22 : 0)); }
  get remaining() { return max(0, areas[this.area].time - this.clock); }
  get vacuum() { return 163 * (1 + this.mods.paws / 100 + (this.skills.magnetCore ? 0.6 : 0)); }
  get speed() { return this.hero.pace * (1 + 0.04 * (this.skills.speed || 0) + (this.skills.booster ? 0.14 : 0) + (this.skills.reflexChip ? 0.1 : 0)); }
  get crit() { return 0.09 + 0.12 * (this.skills.crit || 0) + (this.skills.scope ? 0.18 : 0) + (this.skills.cryoCore ? 0.1 : 0); }
  get owned() { return Object.keys(this.skills).filter(k => k !== 'tea'); }
  get summary() {
    return {
      hero: this.heroId, level: this.level, area: this.area, kills: this.kills, best: this.best,
      time: floor(this.elapsed), credits: this.credits, bosses: this.bossKills, damage: round(this.damage),
      skills: { ...this.skills }, difficulty: this.difficulty
    };
  }

  shuffle(pool) {
    const a = pool.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = floor(this.rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  startArea(n) {
    this.area = n;
    this.layout = layouts[n] || layouts[0];
    this.clock = 0;
    this.wave = 0;
    this.boss = null;
    this.bossStarted = false;
    this.mode = 'battle';
    this.foes = [];
    this.bullets = [];
    this.hazards = [];
    this.gems = [];
    this.effects.length = 0;
    this.orbits = [];
    this.spawnTimer = 0.8;
    this.hordeTimer = 13;
    this.sealTimer = 11;
    this.eliteTimer = 20;
    this.levelWait = 2.4;
    this.sweep = 0;
    this.combo = 0;
    this.comboTime = 0;
    this.ultPulse = 0;
    this.shake = 0;
    this.freeze = 0;
    const sx = this.layout.cx, sy = this.layout.cy;
    Object.assign(this.p, {
      x: sx, y: sy, dx: 0, dy: 0, aim: 0, moving: false, anim: 0, step: 0, face: 1,
      dash: 0, dashCD: 0, immune: 1.4, attack: 0.38, cast: 0, hit: 0
    });
    Object.assign(this.dog, { x: sx - 53, y: sy + 19, face: 1, leap: 0 });
    for (let i = 0; i < 20 + min(n, 8) * 3; i++) {
      const a = i * 2.4, dist = i < 3 ? 165 + i * 43 : 286 + this.rand() * 195;
      this.spawn(i % 5 === 4 ? 1 : 0, a, dist, false, true);
    }
    this.notify('area', n);
  }

  gain(value) {
    this.creditUnits += value * (this.skills.sun ? 1.5 : 1) * (this.skills.k9Armor ? 1.25 : 1) * (1 + this.difficulty * 0.35);
    const diff = floor(this.creditUnits) - this.credits;
    if (diff > 0) {
      this.credits += diff;
      this.notify('credits', diff);
    }
  }

  offer(reroll = false) {
    const old = reroll ? this.choices.map(c => c.id) : [];
    const eligible = artSkills.filter(a => (this.skills[a.id] || 0) < a.max);
    const unlocked = evolutions.filter(a => !this.skills[a.id] && a.needs.every(k => this.skills[k]) && a.needs.reduce((t, k) => t + this.skills[k], 0) >= 3);
    const result = [];
    function take(card) { if (card && result.length < 3 && !result.includes(card)) result.push(card); }
    if (!reroll) take(this.shuffle(unlocked)[0]);
    let shuffled = this.shuffle([...unlocked, ...eligible]).filter(c => !old.includes(c.id));
    if (this.level <= 3) take(shuffled.find(c => c.type === '전술' || c.id === 'cat'));
    if (this.p.hp < this.p.maxHp * 0.4) take(shuffled.find(c => c.id === 'health' || c.id === 'drain'));
    if (this.level > 3 && this.rand() < 0.8) take(shuffled.find(c => this.skills[c.id]));
    if (this.level % 3 === 0) {
      const pairs = evolutions.filter(a => !this.skills[a.id] && a.needs.some(k => this.skills[k])).flatMap(a => a.needs);
      take(shuffled.find(c => pairs.includes(c.id)));
    }
    shuffled.forEach(take);
    this.shuffle([...eligible, ...unlocked]).forEach(take);
    take(fallback);
    this.choices = result;
    this.mode = 'level';
    this.notify(reroll ? 'reroll' : 'level');
  }

  reroll() {
    if (this.mode !== 'level' || !this.rerolls) return false;
    this.rerolls--;
    this.offer(true);
    return true;
  }

  choose(i) {
    const c = this.choices[i], p = this.p;
    if (!c || !['level', 'prize'].includes(this.mode)) return false;
    this.choices = [];
    this.skills[c.id] = (this.skills[c.id] || 0) + 1;
    if (c.id === 'health') { p.maxHp += 12; this.heal(20); }
    if (c.id === 'kevlar') { p.maxHp += 18; this.heal(18); }
    if (c.id === 'bioFilter') { p.maxHp += 15; this.heal(15); }
    if (c.id === 'reflexChip') { p.dashMax *= 0.8; }
    if (c.id === 'ward') p.ward = true;
    if (c.id === 'tea') { this.heal(50); this.charge(50); }
    if (c.id in this.cool) this.cool[c.id] = 0.15;
    const next = this.mode === 'prize';
    this.levelWait = 4;
    this.mode = 'battle';
    p.immune = max(p.immune, 0.75);
    this.notify('learn', c);
    if (next) this.startArea(this.area + 1);
    else this.fx('ring', p.x, p.y, 0.42, { r: 105, color: colorGold });
    return true;
  }

  spawn(kind, angle = null, dist = null, elite = false, initial = false) {
    const p = this.p, boss = kind === 5, m = this.area, tm = m % 8;
    const tierBonus = m >= 8 ? 1 : 0;
    const bossPace = ([72, 105, 96, 84, 114, 88, 118, 108][tm] ?? 96) + tierBonus * 14;
    const bossR = ([52, 47, 54, 58, 54, 58, 50, 60][tm] ?? 54) + tierBonus * 4;
    const bossSize = ([179, 194, 201, 210, 208, 214, 206, 226][tm] ?? 204) + tierBonus * 14;
    const bossDmg = ([18, 20, 22, 24, 26, 28, 30, 34][tm] ?? 26) + tierBonus * 8;
    const base = boss
      ? { hp: areas[m].hp, pace: bossPace, r: bossR, size: bossSize, dmg: bossDmg, xp: 0 }
      : enemies[kind];
    const phase = phases[this.difficulty];
    const mult = (1 + phase.hp * 0.01) * (boss ? 1 : (1 + m * 0.65 + m * m * 0.055 + min(1, this.clock / areas[m].time) * 0.41)) * (elite ? 3.87 : 1);
    let a = angle ?? this.rand() * TAU, distance = dist ?? 430 + this.rand() * 222;
    const elitePace = ([78, 114, 89, 86, 108, 92, 118, 104][tm] ?? 96) + tierBonus * 12;
    const e = {
      uid: ++this.uid, kind, boss, elite,
      r: base.r * (elite ? 1.28 : 1), size: base.size * (elite ? 1.29 : 1),
      pace: (elite ? elitePace : base.pace) * (0.91 + this.rand() * 0.18) * (1.09 + min(m, 8) * 0.075 + phase.speed * 0.01),
      hp: round(base.hp * mult), maxHp: round(base.hp * mult),
      dmg: round(base.dmg * (1 + (boss ? 0 : m * 0.13) + phase.dmg * 0.01)),
      xp: base.xp * (elite ? 3 : 1),
      x: 0, y: 0, knockX: 0, knockY: 0, flash: 0, ice: 0, hitFire: 0, spawn: initial ? 0 : boss ? 0.86 : 0.35,
      walk: this.rand() * 6.28, cool: boss ? 1.1 : this.rand() * 1.8 + 0.6, attack: null, charge: 0, dir: 0, face: 1, stun: 0, cycle: 0, angry: false
    };
    for (let j = 0; j < 14; j++) {
      e.x = p.x + cos(a) * distance;
      e.y = p.y + sin(a) * distance;
      confine(e, this.layout);
      if (d2(p, e) > sq(min(distance * 0.82, boss ? 280 : 315))) break;
      a += 2.39;
    }
    e.face = e.x > p.x ? -1 : 1;
    this.foes.push(e);
    return e;
  }

  summonBoss() {
    this.bossStarted = true;
    const L = this.layout;
    const targetAng = L.loopX ? (this.p.face >= 0 ? 0 : Math.PI) : dir(this.p, { x: L.cx, y: L.cy }) - 0.6;
    this.boss = this.spawn(5, targetAng, 340);
    this.notify('boss', this.area);
    this.shake = 5;
    this.fx('ring', this.boss.x, this.boss.y, 0.9, { r: 115, color: areas[this.area].color });
    this.spawnTimer = 4;
    this.sweep = 1;
  }

  waves(dt) {
    const m = this.area, k = this.clock / areas[m].time;
    if (!this.bossStarted && k >= 1) { this.summonBoss(); return; }
    this.spawnTimer -= dt;
    this.hordeTimer -= dt;
    this.eliteTimer -= dt;
    if (this.wave < 2 && k >= (this.wave + 1) / 3) { this.wave++; this.notify('wave', this.wave); }
    if (this.difficulty > 0) {
      this.sealTimer -= dt;
      if (this.sealTimer <= 0) {
        this.sealTimer = 12 - this.difficulty + (this.bossStarted ? 5 : 0);
        const p = this.p, a = p.moving ? atan2(p.dy, p.dx) : p.aim;
        for (let j = 0; j < this.difficulty; j++) {
          this.hazard(p.x + cos(a) * j * 149, p.y + sin(a) * j * 149, 91, 0.98 + 0.13 * j, 13 + this.area * 3, 'acid');
        }
      }
    }
    if (this.bossStarted) {
      if (this.spawnTimer <= 0 && this.foes.length < 20) {
        this.spawnTimer = 4.8;
        for (let j = 0; j < 4 + m * 2; j++) this.spawn(this.rand() < 0.25 ? 1 : 0);
      }
      return;
    }
    if (this.foes.length >= 145) return;
    if (this.eliteTimer <= 0) {
      this.eliteTimer = 24;
      const heading = this.rand() * TAU;
      this.spawn(4, heading, 406, true);
      if (this.difficulty >= 2) this.spawn(4, heading + Math.PI, 475, true);
      this.notify('guardian', this.area);
    }
    if (this.hordeTimer <= 0) {
      this.hordeTimer = 14 + this.rand() * 3;
      const offset = this.rand() * TAU, num = 30 + 9 * m;
      for (let j = 0; j < num; j++) this.spawn((j % 6 === 2 && this.clock > 26) ? 1 : 0, offset + TAU * j / num, 465 + this.rand() * 40);
      this.notify('horde');
    }
    if (this.spawnTimer <= 0) {
      this.spawnTimer += 0.55;
      const amount = 2 + m + floor(k * 3.3 + this.rand() + 0.25 * m), offset = this.rand() * TAU;
      for (let j = 0; j < amount; j++) {
        const what = this.rand();
        const kind = what < 0.055 && this.clock > 26 ? 4
          : what < 0.115 && (m > 0 || this.clock > 19) ? 2
          : what < 0.19 && (m > 0 || this.clock > 10) ? 3
          : what < 0.39 && this.clock > 5 ? 1 : 0;
        this.spawn(kind, offset + (j % 2) * Math.PI + (this.rand() - 0.5) * 0.92);
      }
    }
  }

  fx(kind, x, y, life, extra = {}) {
    if (this.effects.length > 480) return;
    this.effects.push({ kind, x, y, life, age: 0, ...extra });
  }

  sparks(x, y, n, color, a = 0, spread = TAU, force = 1) {
    const rng = this.flair;
    for (let i = 0; i < n; i++) {
      const t = a + spread * (rng() - 0.5), speed = (75 + 270 * rng()) * force;
      this.fx('spark', x, y, 0.15 + rng() * 0.32, { color, vx: cos(t) * speed, vy: sin(t) * speed, size: 1 + rng() * 3.2 });
    }
  }

  float(obj, text, color, big = false) {
    this.fx('text', obj.x + (this.flair() - 0.5) * 24, obj.y - (obj === this.p ? 49 : obj.size * 0.48), big ? 0.78 : 0.58, {
      text, color, big, drift: (this.flair() - 0.5) * 33
    });
  }

  nearest(o, range = 1e6, exclude = null) {
    let best = null, dist = range * range;
    for (const e of this.foes) {
      if (e.hp <= 0 || e.spawn > 0 || exclude?.has(e.uid)) continue;
      const d = d2(o, e);
      if (d < dist) { best = e; dist = d; }
    }
    return best;
  }

  heal(n) {
    const p = this.p, extra = min(n, p.maxHp - p.hp);
    if (extra > 0) {
      p.hp += extra;
      this.float(p, '+' + extra, '#7ef7a6', true);
      this.notify('heal');
    }
  }

  charge(n) {
    const p = this.p, old = p.ult;
    p.ult = min(100, p.ult + n * (1 + this.mods.charge / 100 + (this.skills.overloadCell ? 0.35 : 0)));
    if (p.ult === 100 && old < 100) this.notify('ready');
  }

  hurt(n, source = null) {
    const p = this.p;
    if (p.immune > 0 || p.hp <= 0 || this.mode !== 'battle' || this.boss?.hp <= 0) return;
    if (p.ward) {
      p.ward = false;
      p.wardTimer = 24 - this.skills.ward * 4;
      p.immune = 0.9;
      this.fx('ring', p.x, p.y, 0.35, { r: 95, color: '#5cc4ff' });
      this.float(p, '방어막', '#a8e6ff', true);
      this.notify('block');
      return;
    }
    p.immune = 0.72;
    p.hp = max(0, p.hp - n);
    p.hit = 0.33;
    this.shake = 6;
    this.freeze = 0.043;
    this.float(p, '−' + n, '#ff6b63', true);
    this.notify('hurt');
    if (source) {
      const a = dir(source, p);
      p.x += cos(a) * 6;
      p.y += sin(a) * 6;
      confine(p, this.layout);
    }
    if (p.hp === 0) {
      if (this.skills.feather && !p.revived) {
        p.revived = true;
        this.heal(Math.ceil(p.maxHp * 0.6));
        p.immune = 3;
        this.fx('ring', p.x, p.y, 0.55, { r: 260, color: colorGold });
        this.notify('revive');
      } else {
        this.mode = 'fallen';
        this.delay = 0.82;
        this.notify('fallen');
      }
    }
  }

  hit(e, scale, a = 0, push = 0, opt = {}) {
    if (e.hp <= 0 || e.spawn > 0 || this.mode !== 'battle') return 0;
    const crit = this.rand() < this.crit;
    let dmg = this.strength * scale * (crit ? 2 : 1) * (e.boss && this.skills.tiger ? 1.45 : 1) * (e.boss && this.skills.bioFilter ? 1.25 : 1) * (e.ice > 0 && this.skills.lotus ? 2 : 1);
    dmg = max(1, round(dmg));
    this.damage += min(e.hp, dmg);
    e.hp = max(0, e.hp - dmg);
    e.flash = 0.104;
    if (push && !e.boss && !e.charge) {
      const amount = push * (e.elite ? 0.25 : e.kind === 4 ? 0.5 : 1);
      e.knockX += cos(a) * amount;
      e.knockY += sin(a) * amount;
    }
    if (crit || !opt.quiet || e.boss) this.float(e, String(dmg), crit ? '#ffd666' : '#f7f3e8', crit);
    if (!opt.quiet) this.sparks(e.x, e.y, crit ? 6 : 3, crit ? colorGold : '#b3f24b', a, 2.8);
    if (e.hp <= 0) this.kill(e);
    return dmg;
  }

  kill(e) {
    this.kills++;
    this.combo = this.comboTime > 0 ? this.combo + 1 : 1;
    this.comboTime = 2.8;
    this.best = max(this.best, this.combo);
    const bossBounty = 35 + this.area * 28 + this.area * this.area * 3;
    this.gain(e.boss ? bossBounty : e.elite ? 8 : 0.28);
    this.charge(e.boss ? 22 : e.elite ? 10 : 0.76);
    if (this.skills.drain && this.kills % 18 === 0) this.heal(this.skills.drain + 1);
    if (this.skills.siphon && this.kills % 12 === 0) this.heal(3);
    this.fx('shade', e.x, e.y, e.boss ? 0.77 : 0.26, { op: e });
    this.sparks(e.x, e.y, e.boss ? 54 : e.elite ? 18 : 5, e.elite || e.boss ? colorGold : '#92d938', 0, TAU, e.boss ? 1.65 : 0.67);
    if (e.boss) { this.bossKills++; return; }
    this.gems.push({ x: e.x, y: e.y, xp: e.xp, speed: 0, phase: this.flair() * 6, age: 0 });
    if (e.elite || this.kills % 103 === 0) {
      this.gems.push({ x: e.x + 15, y: e.y, hp: e.elite ? 14 : 11, speed: 0, phase: 0, age: 0 });
    }
    if (e.elite || this.kills % 83 === 0) { this.sweep = 0.92; this.notify('magnet'); }
    if (this.combo === 30 || this.combo % 100 === 0) this.notify('combo', this.combo);
  }

  blade(x, y, a, speed, range, scale, color = this.hero.color, w = 16, kind = 'wave') {
    this.bullets.push({ x, y, a, speed, left: range, w, scale, color, kind, hit: new Set(), age: 0 });
  }

  swing(a) {
    const p = this.p, c = this.hero.color;
    p.aim = a;
    p.face = cos(a) >= 0 ? 1 : -1;
    p.step = (p.step % 3) + 1;
    p.attack = this.cadence;
    p.anim = min(0.32, p.attack * 0.92);
    p.animTotal = p.anim;
    const fin = p.step === 3, rad = this.reach * (fin ? 1.15 : 1);
    const arc = fin && !this.ranger ? TAU : min(TAU, Math.PI * (this.ranger ? 0.86 : 1.03) + (this.skills.arc || 0) * 0.21);
    let count = 0;
    for (const e of this.foes) {
      if (e.hp <= 0 || e.spawn > 0 || d2(p, e) > sq(rad + e.r)) continue;
      const v = dir(p, e);
      if (d2(p, e) < sq(e.r + 26) || cos(v - a) >= cos(arc * 0.5)) {
        count++;
        this.hit(e, fin ? 1.54 : 1, v, fin ? 250 : 119);
      }
    }
    if (this.ranger) {
      for (let i = fin ? -1 : 0; i <= (fin ? 1 : 0); i++) {
        this.blade(p.x, p.y, a + i * 0.34, 640, 470 + this.reach * 0.5, fin ? 0.92 : 0.84, c, fin ? 24 : 19);
      }
    }
    this.fx('slash', p.x, p.y - 5, fin ? 0.235 : 0.178, { a, r: rad, arc, color: c, outer: this.hero.edge, flip: p.step === 2, strong: fin });
    this.sparks(p.x + cos(a) * rad, p.y + sin(a) * rad, fin ? 9 : 4, c, a + (p.step === 2 ? -1 : 1) * 1.3, 1.7);
    if (count) { this.shake = max(this.shake, fin ? 4.5 : 1.65); if (fin || count > 3) this.freeze = 0.028; }
    this.notify('slash', { fin, count });
  }

  dash(a) {
    const p = this.p;
    if (p.dashCD > 0 || p.cast > 0.28 || this.mode !== 'battle') return false;
    p.dash = 0.155;
    p.dashCD = p.dashMax;
    p.immune = max(p.immune, 0.365);
    p.dashA = a;
    p.dashHits.clear();
    p.face = cos(a) < 0 ? -1 : 1;
    p.aim = a;
    p.anim = 0;
    this.notify('dash');
    this.sparks(p.x, p.y, 13, this.hero.color, a + Math.PI, 1.3);
    return true;
  }

  ultimate() {
    const p = this.p;
    if (p.ult < 100 || this.mode !== 'battle' || p.cast > 0) return false;
    p.ult = this.skills.dragon ? 30 : 0;
    p.immune = 1.4;
    p.cast = 0.82;
    p.dash = 0;
    this.shake = 7;
    this.freeze = 0.095;
    this.ultPulse = 3;
    this.bullets = this.bullets.filter(b => !b.hostile);
    this.fx('ring', p.x, p.y, 0.44, { r: 120, color: '#fff5df' });
    this.notify('ultimate');
    return true;
  }

  burst() {
    const p = this.p, c = this.hero.color, n = this.ultPulse;
    const r = this.ranger ? 365 : 501, m = this.skills.dragon ? 1.65 : 1;
    this.shake = 9;
    this.ultPulse--;
    this.fx('slash', p.x, p.y, 0.41, { a: 1.7 * n, r: r * (0.36 + n * 0.19), arc: TAU, color: '#fff5e8', outer: this.hero.edge, strong: true, flip: n % 2 === 1 });
    this.fx('ring', p.x, p.y, 0.52, { r, color: c });
    this.sparks(p.x, p.y, 42, c, 0, TAU, 2.4);
    for (const e of this.foes) if (d2(e, p) < sq(r + e.r)) this.hit(e, (this.ranger ? 3.6 : 5.3) * m, dir(p, e), 194, { quiet: n !== 3 });
    if (this.ranger) {
      for (let j = 0; j < 13; j++) this.blade(p.x, p.y, TAU * j / 13 + n * 1.1, 715, 689, m * 1.27, c, 26);
    }
    this.notify('burst', n);
  }

  handlePlayer(dt, input) {
    const p = this.p;
    for (const k of ['attack', 'dashCD', 'hit', 'immune', 'anim', 'haste', 'cast', 'wardTimer']) p[k] = max(0, p[k] - dt);
    if (!p.wardTimer && this.skills.ward) p.ward = true;
    this.charge(dt * 1.34);
    const mx = input.x || 0, my = input.y || 0, mag = hypot(mx, my), factor = mag > 1 ? 1 / mag : 1;
    p.dx = mx * factor;
    p.dy = my * factor;
    const freeAim = Number.isFinite(input.aim);
    if (input.ult) this.ultimate();
    if (input.dash) this.dash(mag > 0.08 ? atan2(my, mx) : freeAim ? input.aim : p.aim);
    if (this.ultPulse > 0 && p.cast <= 0.11 + 0.185 * this.ultPulse) this.burst();
    p.moving = mag > 0.065;
    if (p.dash > 0) {
      const a = p.dashA, step = min(p.dash, dt) * 1450;
      this.fx('trail', p.x, p.y, 0.217, { a, face: p.face, color: this.hero.color });
      p.x += cos(a) * step;
      p.y += sin(a) * step;
      confine(p, this.layout);
      p.dash = max(0, p.dash - dt);
      for (const e of this.foes) {
        if (e.hp <= 0 || e.spawn > 0 || p.dashHits.has(e.uid) || d2(e, p) > sq(e.r + 54)) continue;
        if (!p.dashHits.size && this.skills.necklace) { this.heal(5); p.haste = 2; }
        p.dashHits.add(e.uid);
        this.hit(e, 2.45, a, 203);
      }
      if (p.dash <= 0) {
        p.attack = 0;
        this.shake = 3;
        this.fx('slash', p.x, p.y, 0.2, { a, r: 95, arc: Math.PI * 0.94, color: this.hero.color, outer: this.hero.edge, strong: true });
      }
    } else {
      if (p.moving) {
        p.walk += dt * (0.73 + 0.27 * min(1, mag));
        if (!p.anim && abs(mx) > 0.07) p.face = mx > 0 ? 1 : -1;
        const movement = this.speed * dt * (p.cast > 0.21 ? 0.52 : 1);
        p.x += p.dx * movement;
        p.y += p.dy * movement;
        confine(p, this.layout);
      }
      const aim = this.nearest(p, this.ranger ? 530 : this.reach + 59);
      if (!p.anim && p.moving && !aim) p.aim = atan2(p.dy, p.dx);
      if (!p.attack && p.cast < 0.25 && (freeAim || aim)) this.swing(freeAim ? input.aim : dir(p, aim));
    }
  }

  spells(dt) {
    const s = this.skills, p = this.p, dog = this.dog;
    dog.t += dt;
    for (const k in this.cool) this.cool[k] -= dt;
    if (dog.leap > 0) {
      dog.leap = max(0, dog.leap - dt);
      const f = 1 - dog.leap / 0.25;
      dog.x = dog.fromX * (1 - f) + dog.toX * f;
      dog.y = dog.fromY * (1 - f) + dog.toY * f;
      if (dog.leap <= 0) {
        const r = 120 + 10 * s.cat;
        this.fx('ring', dog.x, dog.y, 0.28, { r, color: colorGold });
        this.sparks(dog.x, dog.y, 9, colorGold);
        for (const e of this.foes) if (d2(e, dog) < sq(r + e.r)) this.hit(e, 1.4 + 0.6 * s.cat, dir(dog, e), 125);
        if (s.phoenix) for (let n = 0; n < 8; n++) this.blade(dog.x, dog.y, TAU * n / 8, 444, 333, 1.22, '#ff8533', 18, 'phoenix');
        this.notify('cat');
      }
    } else {
      const x = p.x - p.face * 50 + cos(dog.t * 2.55) * 11, y = p.y + 24 + sin(dog.t * 3) * 12;
      if (abs(x - dog.x) > 7) dog.face = x > dog.x ? 1 : -1;
      dog.x += (x - dog.x) * dt * 6;
      dog.y += (y - dog.y) * dt * 6;
      const target = s.cat && this.cool.cat <= 0 ? this.nearest(p, 440) : null;
      if (target) {
        Object.assign(dog, { leap: 0.25, fromX: dog.x, fromY: dog.y, toX: target.x, toY: target.y, face: target.x > dog.x ? 1 : -1 });
        this.cool.cat = 2 - s.cat * 0.28;
      }
    }
    if (s.light && this.cool.light <= 0 && this.nearest(p, 500)) {
      this.cool.light = 2;
      for (let k = 0; k < (s.storm ? 2 : 1); k++) {
        let o = p;
        const hit = new Set();
        for (let i = 0; i < s.light * 2 + 1; i++) {
          const e = this.nearest(o, i ? 280 : 510, hit);
          if (!e) break;
          hit.add(e.uid);
          this.fx('bolt', o.x, o.y, 0.34, { tx: e.x, ty: e.y, offset: this.flair() * 6, color: '#d7b8ff' });
          this.hit(e, 0.9 + 0.25 * s.light, dir(o, e), 25);
          o = e;
        }
      }
      this.notify('light');
    }
    if (s.ice && this.cool.ice <= 0 && this.nearest(p, s.lotus ? 2000 : 284)) {
      const r = s.lotus ? 2000 : 282 + 21 * s.ice;
      this.cool.ice = 6 - 0.6 * s.ice;
      for (const e of this.foes) if (e.spawn <= 0 && e.hp > 0 && d2(p, e) < r * r) {
        e.ice = (1 + s.ice * 0.5) * (e.boss ? 0.29 : e.elite ? 0.72 : 1);
        this.hit(e, 0.55 + 0.3 * s.ice, dir(p, e));
      }
      this.fx('frost', p.x, p.y, 0.7, { r: min(819, r), color: '#6be3ff' });
      this.notify('ice');
    }
    if (s.knives && this.cool.knives <= 0) {
      const target = this.nearest(p, 682);
      if (target) {
        this.cool.knives = 2.4;
        const n = s.knives + 2;
        for (let i = 0; i < n; i++) this.blade(p.x, p.y, dir(p, target) + (i - (n - 1) * 0.5) * 0.186, 781, 790, s.storm ? 2.76 : 1.38, '#7effc4', 14, 'knife');
      }
    }
    if (s.fire) {
      const n = s.fire + 1;
      for (let j = 0; j < n; j++) {
        let orb = this.orbits[j] ?? (this.orbits[j] = {});
        orb.a = this.elapsed * 3.26 + TAU * j / n;
        orb.x = p.x + cos(orb.a) * 132;
        orb.y = p.y + sin(orb.a) * 132;
        for (const e of this.foes) if (e.hitFire <= 0 && e.spawn <= 0 && d2(e, orb) < sq(e.r + 24)) {
          this.hit(e, 0.46 + 0.12 * s.fire, dir(p, e), 55, { quiet: true });
          e.hitFire = 0.265;
          this.sparks(e.x, e.y, 3, '#ff9c3b');
        }
      }
    }
  }

  hostile(source, a, speed, dmg, color = '#9ef026', w = 9, kind = 'shot') {
    this.bullets.push({ x: source.x, y: source.y, a, speed, left: 1250, dmg, color, w, kind, age: 0, hostile: true });
  }

  fly(dt) {
    const p = this.p;
    for (const b of this.bullets) {
      const u = b.speed * dt;
      b.age += dt;
      b.x += cos(b.a) * u;
      b.y += sin(b.a) * u;
      b.left -= u;
      if (b.hostile) {
        if (d2(b, p) < sq(13 + b.w)) {
          this.hurt(b.dmg, b);
          b.left = -1;
          this.sparks(b.x, b.y, 5, b.color);
        }
      } else {
        for (const e of this.foes) {
          if (e.hp <= 0 || e.spawn > 0 || d2(b, e) > sq(e.r + b.w) || b.hit.has(e.uid)) continue;
          this.hit(e, b.scale, b.a, 28, { quiet: b.kind === 'phoenix' });
          b.hit.add(e.uid);
          if (b.kind === 'wave' && b.hit.size === 1) this.notify('cut');
        }
      }
    }
    this.bullets = this.bullets.filter(b => b.left > 0 && abs(b.x - p.x) < 1450 && abs(b.y - p.y) < 1200);
  }

  pickups(dt) {
    const p = this.p, r = this.vacuum, dog = this.dog;
    this.sweep = max(0, this.sweep - dt);
    for (let gem of this.gems) {
      gem.age += dt;
      const playerDist = d2(gem, p), dogDist = d2(gem, dog);
      if (gem.speed || (gem.hp ? (playerDist < 68 * 68 || dogDist < 39 * 39) : (playerDist < r * r || dogDist < 88 * 88 || this.sweep || gem.age > 26))) {
        const d = Math.sqrt(playerDist);
        gem.speed = min(1200, gem.speed + dt * 2580);
        if (d < 22 + gem.speed * dt || dogDist < 29 * 29) {
          if (gem.hp) this.heal(gem.hp);
          else { this.xp += gem.xp; this.notify('drop'); }
          gem.used = true;
          this.fx('mote', gem.x, gem.y, 0.22, { color: gem.hp ? '#ff5964' : '#4ef5c8' });
        } else {
          gem.x += (p.x - gem.x) / d * gem.speed * dt;
          gem.y += (p.y - gem.y) / d * gem.speed * dt;
        }
      }
    }
    this.gems = this.gems.filter(g => !g.used);
  }

  windup(e, type, t, r, range = 0, angle = dir(e, this.p)) {
    e.attack = { type, time: t, total: t, r, range, a: angle };
    e.face = cos(angle) >= 0 ? 1 : -1;
    if (e.boss) this.notify('warn', type);
  }

  hazard(x, y, r, wait, dmg, style = 'fire') {
    this.hazards.push({ x, y, r, time: wait, total: wait, dmg, style });
  }

  bossMove(e) {
    const m = this.area % 8, a = dir(e, this.p), d = Math.sqrt(d2(e, this.p)), p = this.p;
    if (!e.angry && e.hp <= e.maxHp * (this.difficulty === 3 ? 0.78 : 0.46)) {
      e.angry = true;
      this.notify('rage', m);
      this.fx('ring', e.x, e.y, 0.55, { r: 198, color: colorRed });
      this.shake = 4;
      this.windup(e, 'radial', 0.94, 111);
      return;
    }
    const phase = e.cycle++ % 4;
    if (m === 0) {
      if (phase === 1 || d > 325) this.windup(e, 'rush', 0.89, 55, min(d + 126, 554), a);
      else if (phase === 2) {
        this.windup(e, 'slam', 1.02, 204);
        const n = e.angry ? 9 : 6;
        for (let i = 0; i < n; i++) this.hazard(e.x + cos(a + TAU * i / n) * 278, e.y + sin(a + TAU * i / n) * 278, 76, 1.27, e.dmg - 3);
      } else this.windup(e, 'slam', 0.8, 174);
    } else if (m === 1) {
      if (phase === 1 || phase === 2) this.windup(e, 'rush', phase === 1 ? 0.68 : 0.56, 44, min(d + 250, 645), a);
      else if (phase === 3) this.windup(e, 'radial', 0.68, 79);
      else {
        this.windup(e, 'fan', 0.74, 80);
        this.hazard(p.x, p.y, 89, 0.98, e.dmg, 'frost');
        for (let j = 0; j < (e.angry ? 8 : 5); j++) {
          const theta = TAU * j / (e.angry ? 8 : 5) + a;
          this.hazard(p.x + cos(theta) * 194, p.y + sin(theta) * 194, 70, 1.42, e.dmg, 'frost');
        }
      }
    } else if (m === 2) {
      if (phase === 0) this.windup(e, 'rush', 0.66, 63, min(686, d + 160), a);
      if (phase === 1) this.windup(e, 'cleave', 0.78, 295, 0, a);
      if (phase === 2) {
        this.windup(e, 'radial', 0.76, 134);
        for (let j = 0; j < 5; j++) {
          this.hazard(p.x + cos(a + Math.PI / 2) * (j - 2) * 153, p.y + sin(a + Math.PI / 2) * (j - 2) * 153, 82, 0.9 + abs(j - 2) * 0.22, e.dmg);
        }
      }
      if (phase === 3) {
        this.windup(e, 'fan', 0.79, 81, 0, a);
        for (let j = 0; j < (e.angry ? 10 : 6); j++) {
          const theta = TAU * j / (e.angry ? 10 : 6) + a;
          this.hazard(p.x + cos(theta) * 255, p.y + sin(theta) * 255, 82, 1.35, e.dmg);
        }
      }
    } else if (m === 3) {
      // 4장 보스: 역병 리바이어던 (산성 포자 융단 + 독성 폭발 + 방사형 독탄)
      if (phase === 0) {
        this.windup(e, 'slam', 0.88, 220);
        const n = e.angry ? 9 : 6;
        for (let j = 0; j < n; j++) {
          const theta = TAU * j / n + a;
          this.hazard(p.x + cos(theta) * 195, p.y + sin(theta) * 195, 84, 1.15, e.dmg - 2, 'acid');
        }
      } else if (phase === 1) this.windup(e, 'rush', 0.72, 58, min(580, d + 180), a);
      else if (phase === 2) this.windup(e, 'radial', 0.72, 128);
      else {
        this.windup(e, 'fan', 0.72, 86, 0, a);
        this.hazard(p.x, p.y, 96, 0.96, e.dmg, 'acid');
      }
    } else if (m === 4) {
      // 5장 보스: 볼트 저거너트 (초고속 전격 돌진 + 십자 방전 + 광역 절단)
      if (phase === 0 || phase === 2) {
        this.windup(e, 'rush', 0.56, 52, min(720, d + 240), a);
      } else if (phase === 1) {
        this.windup(e, 'cleave', 0.72, 290, 0, a);
        for (let j = 0; j < 4; j++) {
          const theta = j * Math.PI * 0.5;
          this.hazard(p.x + cos(theta) * 165, p.y + sin(theta) * 165, 82, 1.05, e.dmg, 'frost');
        }
      } else {
        this.windup(e, 'radial', 0.68, 130);
        this.hazard(p.x, p.y, 92, 0.92, e.dmg, 'frost');
      }
    } else if (m === 5) {
      // 6장 보스: 인페르노 골리앗 (화염 앵커 강타 + 연쇄 화염 고리 + 부채꼴 화염탄)
      if (phase === 0) {
        this.windup(e, 'slam', 0.85, 235);
        const n = e.angry ? 10 : 7;
        for (let j = 0; j < n; j++) {
          const theta = TAU * j / n + a;
          this.hazard(e.x + cos(theta) * 290, e.y + sin(theta) * 290, 82, 1.2, e.dmg - 2);
        }
      } else if (phase === 1) this.windup(e, 'fan', 0.68, 86, 0, a);
      else if (phase === 2) this.windup(e, 'rush', 0.68, 60, min(640, d + 180), a);
      else {
        this.windup(e, 'cleave', 0.76, 310, 0, a);
        for (let j = 0; j < 5; j++) this.hazard(p.x + cos(a + Math.PI / 2) * (j - 2) * 145, p.y + sin(a + Math.PI / 2) * (j - 2) * 145, 78, 1.0 + abs(j - 2) * 0.18, e.dmg);
      }
    } else if (m === 6) {
      // 7장 보스: 키메라 프로토타입 (연속 도약 돌진 + 쌍낫 광역 절단 + 생체 탄막)
      if (phase === 0 || phase === 1) this.windup(e, 'rush', phase === 0 ? 0.58 : 0.48, 48, min(740, d + 260), a);
      else if (phase === 2) {
        this.windup(e, 'cleave', 0.68, 305, 0, a);
        for (let j = 0; j < (e.angry ? 8 : 5); j++) {
          const theta = TAU * j / (e.angry ? 8 : 5) + a;
          this.hazard(p.x + cos(theta) * 215, p.y + sin(theta) * 215, 80, 1.18, e.dmg, 'acid');
        }
      } else this.windup(e, 'fan', 0.66, 84, 0, a);
    } else {
      // 8장 최종 보스: 오메가 숙주 · 제로 (돌진 + 거대 혈광 절단 + 전방위 탄막 + 십자 폭격)
      if (phase === 0) {
        this.windup(e, 'rush', 0.56, 64, min(760, d + 220), a);
        this.hazard(p.x, p.y, 94, 0.96, e.dmg);
      } else if (phase === 1) {
        this.windup(e, 'cleave', 0.7, 330, 0, a);
        for (let j = 0; j < 6; j++) {
          const theta = TAU * j / 6 + a;
          this.hazard(p.x + cos(theta) * 230, p.y + sin(theta) * 230, 84, 1.15, e.dmg);
        }
      } else if (phase === 2) {
        this.windup(e, 'radial', 0.66, 150);
        for (let j = 0; j < 5; j++) {
          this.hazard(p.x + cos(a + Math.PI / 2) * (j - 2) * 155, p.y + sin(a + Math.PI / 2) * (j - 2) * 155, 86, 0.88 + abs(j - 2) * 0.2, e.dmg);
        }
      } else {
        this.windup(e, 'fan', 0.66, 90, 0, a);
        const n = e.angry ? 12 : 8;
        for (let j = 0; j < n; j++) {
          const theta = TAU * j / n + a;
          this.hazard(p.x + cos(theta) * 265, p.y + sin(theta) * 265, 84, 1.25, e.dmg);
        }
      }
    }
  }

  execute(e) {
    const q = e.attack, p = this.p, d = d2(e, p), m = this.area, a = q.a;
    const color = areas[m].color;
    e.attack = null;
    e.cool = e.boss ? (e.angry ? 0.68 : 1.06) * (m === 1 ? 0.85 : 1) : 2.65 + this.rand();
    e.stun = e.boss ? 0.41 : 0.3;
    if (q.type === 'rush') {
      e.charge = q.range;
      e.dir = a;
      e.stun = 0;
      if (e.boss && m === 1 && e.cycle % 4 === 2) e.cool = 0.43;
    } else if (q.type === 'orb') {
      this.hostile(e, a, 204 + 15 * m, e.dmg, '#a8f030');
      if (e.elite || m > 0) {
        this.hostile(e, a - 0.32, 197, e.dmg, '#a8f030');
        this.hostile(e, a + 0.32, 197, e.dmg, '#a8f030');
      }
    } else if (q.type === 'slam' || q.type === 'explode') {
      if (d < sq(q.r + 7)) this.hurt(e.dmg, e);
      this.fx('smash', e.x, e.y, 0.46, { r: q.r, color: q.type === 'explode' ? '#9ef026' : e.kind === 4 ? '#70baff' : '#ff6b3d' });
      this.sparks(e.x, e.y, e.boss ? 32 : 14, q.type === 'explode' ? '#c5ff4a' : '#ffae54', 0, TAU, e.boss ? 1.55 : 1);
      if (e.boss) this.shake = 9;
      this.notify('smash', e.boss);
      if (q.type === 'explode') e.hp = 0;
    } else if (q.type === 'cleave') {
      if (d < sq(q.r + 5) && cos(dir(e, p) - a) > cos(1.52)) this.hurt(e.dmg + 2, e);
      this.fx('slash', e.x, e.y, 0.32, { a, r: q.r, arc: 3.04, color: '#ffad82', outer: '#ff1738', strong: true });
      this.notify('smash', true);
      this.shake = 5;
      if (e.angry) for (let i = -2; i <= 2; i++) this.hostile(e, a + i * 0.43, 264, e.dmg - 5, color, 11, 'bolt');
    } else if (q.type === 'fan') {
      const k = e.elite ? 2 : e.angry ? 4 : 3;
      for (let i = -k; i <= k; i++) this.hostile(e, a + i * 0.24, 222 + 20 * m, e.dmg - 6, color, 11, 'bolt');
      this.fx('ring', e.x, e.y, 0.3, { r: 84, color });
    } else if (q.type === 'radial') {
      const k = e.elite ? 9 : e.angry ? 18 : 13;
      for (let i = 0; i < k; i++) this.hostile(e, a + TAU * (i + 0.5) / k, 147 + m * 16, e.dmg - 6, color, 10, 'bolt');
      this.fx('ring', e.x, e.y, 0.35, { r: q.r, color });
      this.notify('smash', false);
    }
  }

  separate(e) {
    const gx = floor(e.x / 56), gy = floor(e.y / 56);
    const wrapX = x => ((x % 32) + 32) % 32;
    const wrapY = y => ((y % 24) + 24) % 24;
    for (let j = gy - 1; j <= gy + 1; j++) for (let i = gx - 1; i <= gx + 1; i++) {
      const items = this.grid[wrapY(j) * 32 + wrapX(i)];
      if (!items) continue;
      for (const o of items) {
        const x = e.x - o.x, y = e.y - o.y, q = x * x + y * y, r = (e.r + o.r) * 1.018;
        if (q >= r * r || q < 1e-5) continue;
        const dist = Math.sqrt(q), v = (r - dist) * 0.44 / dist, ratio = e.boss ? 0 : o.boss ? 1 : 0.5;
        e.x += x * v * ratio; e.y += y * v * ratio;
        o.x -= x * v * (1 - ratio); o.y -= y * v * (1 - ratio);
      }
    }
    this.grid[wrapY(gy) * 32 + wrapX(gx)].push(e);
  }

  enemies(dt) {
    const p = this.p;
    for (const row of this.grid) row.length = 0;
    for (const e of this.foes) {
      if (e.hp <= 0) continue;
      if (e.spawn > 0) { e.spawn = max(0, e.spawn - dt); continue; }
      e.flash = max(0, e.flash - dt);
      e.hitFire = max(0, e.hitFire - dt);
      if (abs(e.knockX) + abs(e.knockY) > 0.1) {
        e.x += e.knockX * dt; e.y += e.knockY * dt;
        e.knockX *= 0.832; e.knockY *= 0.832;
        confine(e, this.layout);
      }
      if (e.ice > 0) { e.ice = max(0, e.ice - dt); this.separate(e); continue; }
      e.stun = max(0, e.stun - dt);
      e.cool -= dt;
      const dist = hypot(p.x - e.x, p.y - e.y) || 0.01;
      if (e.attack) {
        e.attack.time -= dt;
        if (e.attack.time <= 0) this.execute(e);
      } else if (e.charge > 0) {
        const step = min(e.charge, dt * (e.boss ? 824 : 485));
        e.walk += dt * 18;
        if (this.rand() < 0.59) this.fx('dashSmoke', e.x, e.y, 0.24, { r: e.r * 1.16, color: colorRed });
        e.x += step * cos(e.dir); e.y += step * sin(e.dir); e.charge -= step;
        if (e.charge <= 0) e.stun = e.boss ? 0.33 : 0.48;
        if (d2(p, e) < sq(e.r + (e.boss ? 20 : 12))) this.hurt(e.dmg, e);
      } else if (!e.stun) {
        const a = dir(e, p);
        e.face = p.x > e.x ? 1 : -1;
        if (e.cool <= 0) {
          if (e.boss) this.bossMove(e);
          else if (e.elite) {
            const em = this.area % 3;
            if (em === 0 && dist < 381) {
              this.windup(e, 'fan', 0.76, 56);
            } else if (em === 1 && dist < 388) {
              this.windup(e, 'rush', 0.66, 39, dist + 153);
              this.hazard(e.x, e.y, 91, 0.86, e.dmg - 4, 'frost');
            } else if (em === 2 && dist < 476) {
              this.windup(e, 'radial', 0.77, 92);
              this.hazard(p.x, p.y, 98, 1.21, e.dmg);
            }
          } else if (e.kind === 1 && dist < 268 && dist > 75) this.windup(e, 'rush', 0.51, 22, dist + 90);
          else if (e.kind === 2 && dist < 463) this.windup(e, 'orb', 0.61, 23, dist + 50);
          else if (e.kind === 4 && dist < 108) this.windup(e, 'slam', e.elite ? 0.79 : 0.69, e.elite ? 149 : 106);
        }
        if (e.kind === 3 && dist < 81) this.windup(e, 'explode', 0.68, 104);
        if (!e.attack) {
          let v = dist > e.r + 12 ? 1 : 0;
          if (e.kind === 2 && !e.boss) v = dist > 316 ? 1 : dist < 213 ? -0.57 : 0;
          if (e.boss && dist < 88) v = 0;
          const speed = dt * e.pace * v * (e.angry ? 1.28 : 1);
          e.x += speed * cos(a); e.y += speed * sin(a);
          e.walk += dt * (v ? 11.1 : 2.4);
          if (dist < e.r + 17 && e.kind !== 3 && !e.boss) this.hurt(e.dmg, e);
        }
      }
      confine(e, this.layout);
      if (e.charge <= 0 && !e.attack) this.separate(e);
    }
    for (const h of this.hazards) {
      h.time -= dt;
      if (h.time <= 0) {
        if (d2(p, h) < sq(h.r + 7)) this.hurt(h.dmg, h);
        const color = h.style === 'frost' ? '#7be6ff' : h.style === 'acid' ? '#a6f028' : '#ff683b';
        this.fx('smash', h.x, h.y, 0.36, { r: h.r, color });
        this.sparks(h.x, h.y, 9, color);
      }
    }
    this.hazards = this.hazards.filter(h => h.time > 0);
    this.foes = this.foes.filter(e => e.hp > 0);
  }

  clearArea() {
    this.mode = 'clearing';
    this.delay = 1.52;
    this.shake = 8;
    this.freeze = 0.08;
    this.bullets = [];
    this.hazards = [];
    this.p.immune = 2;
    for (const e of this.foes) this.fx('shade', e.x, e.y, 0.5, { op: e });
    this.foes = [];
    for (const g of this.gems) {
      if (g.xp) this.xp += g.xp;
      else if (g.hp && d2(g, this.p) < 14400) this.heal(g.hp);
    }
    this.gems = [];
    this.fx('ring', this.boss.x, this.boss.y, 0.63, { r: 600, color: colorGold });
    this.notify('clear', this.area);
  }

  updateEffects(dt) {
    this.shake = max(0, this.shake - dt * 32);
    for (const f of this.effects) f.age += dt;
    this.effects = this.effects.filter(f => f.age < f.life);
  }

  tick(input = {}, dt = TICK) {
    if (this.mode === 'level' || this.mode === 'prize' || this.mode === 'end') return;
    if (this.freeze > 0) { this.freeze = max(0, this.freeze - dt); return; }
    this.updateEffects(dt);
    if (this.mode === 'clearing' || this.mode === 'fallen') {
      this.delay -= dt;
      if (this.delay <= 0) {
        if (this.mode === 'fallen' || this.area >= areas.length - 1) {
          const win = this.mode === 'clearing';
          this.mode = 'end';
          this.notify('end', win ? 'win' : 'loss');
        } else {
          this.heal(Math.ceil(this.p.maxHp * 0.3));
          this.mode = 'prize';
          const pool = treasures.filter(t => !this.skills[t.id]);
          this.choices = this.shuffle(pool).slice(0, 3);
          if (!this.choices.length) this.choices = [fallback];
          this.notify('prize');
        }
      }
      return;
    }
    this.clock += dt;
    this.elapsed += dt;
    this.comboTime = max(0, this.comboTime - dt);
    this.levelWait = max(0, this.levelWait - dt);
    this.waves(dt);
    this.handlePlayer(dt, input);
    this.spells(dt);
    this.fly(dt);
    if (this.mode !== 'battle') return;
    this.enemies(dt);
    if (this.mode !== 'battle') return;
    this.pickups(dt);
    if (this.boss && this.boss.hp <= 0) { this.clearArea(); return; }
    if (this.xp >= this.need && !this.levelWait && !this.p.dash && !this.p.cast && (!this.boss || this.boss.spawn <= 0)) {
      this.xp -= this.need;
      this.level++;
      this.offer();
    }
  }
}
