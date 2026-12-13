import { W, H, TAU, seedRandom } from './engine.js';
import { clamp, areas } from './book.js';
import { rects } from './atlas.js';
import { buildMaps } from './sprites.js';

const { min, max, cos, sin, atan2, hypot, pow, abs, PI } = Math;
const halfPi = PI * 0.5;
const mix = (a, b, v) => a + (b - a) * v;

function circle(c, x, y, r, fill, stroke, width = 1) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.lineWidth = width; c.strokeStyle = stroke; c.stroke(); }
}

function line(c, x, y, X, Y, w, col) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(X, Y);
  c.strokeStyle = col;
  c.lineWidth = w;
  c.stroke();
}

function crystal(c, x, y, w, h, col) {
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(x, y - h);
  c.lineTo(x + w, y);
  c.lineTo(x, y + h);
  c.lineTo(x - w, y);
  c.closePath();
  c.fill();
}

export async function preloadArt() {
  const sheetNames = Object.keys(rects);
  const loaded = await Promise.all(sheetNames.map(name => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve([name, img]);
    img.onerror = () => reject(new Error('스프라이트 로드 실패: ' + name));
    img.src = 'art/' + name + '.webp';
  })));
  const assets = { ...Object.fromEntries(loaded), ...buildMaps() };
  return { assets, rects };
}

function surface(w, h) {
  const b = document.createElement('canvas');
  b.width = w;
  b.height = h;
  return b;
}

export class Painter {
  constructor(canvas, bundle, create = surface) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.art = bundle.assets;
    this.rects = bundle.rects;
    this.make = create;
    this.glows = new Map();
    this.view = { x: 0, y: 0, w: 0, h: 0, z: 1 };
    this.w = 0;
    this.h = 0;
    this.rng = seedRandom(72);
    this.dust = Array.from({ length: 93 }, (_, i) => ({
      x: this.rng() * W, y: this.rng() * H, s: this.rng() * 1.5 + 0.32, a: this.rng() * TAU, big: i % 5 === 2
    }));
    this.pAnim = {
      legIdx: 0, prevLegIdx: 0, legBlend: 1, walkPhase: 0,
      upIdx: 0, prevUpIdx: 0, upBlend: 1,
      face: 1, upLean: 0, sx: 1, sy: 1, lx: 0, ly: 0,
      walkAmt: 0, ghosts: []
    };
    this.dogAnim = { x: 0, y: 0, phase: 0, idx: 0, prevIdx: 0, blend: 1, moving: false };
    this.flashes = {};
    for (const key of Object.keys(this.rects)) {
      if (!this.art[key]) continue;
      const b = create(this.art[key].width, this.art[key].height);
      const c = b.getContext('2d');
      c.drawImage(this.art[key], 0, 0);
      c.globalCompositeOperation = 'source-in';
      c.fillStyle = '#fffce6';
      c.fillRect(0, 0, b.width, b.height);
      this.flashes[key] = b;
    }
  }

  resize(w, h, dpr = 1) {
    if (w <= 0 || h <= 0) return;
    this.w = w;
    this.h = h;
    this.dpr = clamp(min(dpr, Math.sqrt(3600000 / (w * h))), 0.75, 2);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.imageSmoothingQuality = 'medium';
    const z = max(w / W, h / H, min(h / 823, w / 1072));
    Object.assign(this.view, { w: w / z, h: h / z, z });
    this.lock = false;
    const grad = this.ctx.createRadialGradient(w * 0.5, h * 0.46, min(w, h) * 0.28, w * 0.5, h * 0.48, hypot(w, h) * 0.51);
    grad.addColorStop(0, '#06080d00');
    grad.addColorStop(0.72, '#06080d38');
    grad.addColorStop(1, '#020308c4');
    this.shade = grad;
  }

  camera(run, dt, shake) {
    const p = run.p, v = this.view, L = run.layout;
    let x, y;
    if (L.loopX) {
      // 무한 가로 통로: X는 제한 없이 주인공을 계속 추적
      x = p.x - v.w / 2;
    } else {
      x = v.w >= L.w ? (L.w - v.w) / 2 : clamp(p.x - v.w / 2, 0, L.w - v.w);
    }
    y = v.h >= L.h ? (L.h - v.h) / 2 : clamp(p.y - v.h / 2, 0, L.h - v.h);
    const f = !this.lock || run.clock < 0.1 ? 1 : 1 - Math.exp(-13 * dt);
    v.x = mix(v.x, x, f);
    v.y = mix(v.y, y, f);
    this.lock = true;
    let amount = shake ? run.shake : 0;
    this.camX = v.x + (this.rng() * 2 - 1) * amount;
    this.camY = v.y + (this.rng() * 2 - 1) * amount;
  }

  pointAngle(p, x, y) {
    const v = this.view;
    return atan2(y / v.z + v.y - p.y, x / v.z + v.x - p.x);
  }

  visible(x, y, m = 90) {
    const v = this.view;
    return x > v.x - m && x < v.x + v.w + m && y > v.y - m && y < v.y + v.h + m;
  }

  glow(x, y, r, col, alpha = 1) {
    const c = this.ctx;
    if (!this.glows.has(col)) {
      const b = this.make(144, 144), bc = b.getContext('2d');
      const g = bc.createRadialGradient(72, 72, 0, 72, 72, 72);
      g.addColorStop(0, col + 'ed');
      g.addColorStop(0.3, col + '78');
      g.addColorStop(1, col + '00');
      bc.fillStyle = g;
      bc.fillRect(0, 0, 144, 144);
      this.glows.set(col, b);
    }
    const op = c.globalAlpha;
    c.globalAlpha = op * alpha;
    c.drawImage(this.glows.get(col), x - r, y - r, r * 2, r * 2);
    c.globalAlpha = op;
  }

  sprite(sheet, i, x, bottom, size, face = 1, flash = 0, opt = null) {
    const c = this.ctx, [sx, sy, sw, sh] = this.rects[sheet][i];
    const ratio = opt?.byHeight ? (size / sh) : (size / max(sw, sh));
    const w = ratio * sw, h = ratio * sh;
    const py = (opt?.pivotY ?? 0) * h;
    c.save();
    c.translate(x, bottom - py);
    if (opt?.rot) c.rotate(opt.rot);
    const scaleX = (opt?.sx ?? 1) * face;
    const scaleY = opt?.sy ?? 1;
    if (scaleX !== 1 || scaleY !== 1) c.scale(scaleX, scaleY);
    c.drawImage(this.art[sheet], sx, sy, sw, sh, -w * 0.5, -h + py, w, h);
    if (flash > 0) {
      c.globalAlpha *= flash;
      c.drawImage(this.flashes[sheet], sx, sy, sw, sh, -w * 0.5, -h + py, w, h);
    }
    c.restore();
  }

  shadow(x, y, r, opacity = 0.58) {
    const c = this.ctx;
    c.save();
    c.translate(x, y);
    c.scale(1, 0.338);
    c.globalAlpha *= opacity;
    this.glow(0, 0, r * 1.7, '#010309');
    circle(c, 0, 0, r * 0.81, '#020410bd');
    c.restore();
  }

  draw(run, dt, prefs = {}, aim = null) {
    if (!this.w || !this.h) return;
    this.camera(run, dt, prefs.shake !== false);
    const c = this.ctx, v = this.view, t = run.elapsed, p = run.p, k = this.dpr * v.z, L = run.layout;
    c.setTransform(k, 0, 0, k, -this.camX * k, -this.camY * k);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#05070b';
    c.fillRect(this.camX - 40, this.camY - 40, v.w + 80, v.h + 80);

    const map = this.art['map-' + run.area];
    if (L.loopX) {
      // 무한 반복 지하 통로: 카메라 시야에 걸쳐 가로 타일을 이음새 없이 무한 반복 렌더링
      const tw = L.tileW;
      const startTile = Math.floor((this.camX - 4) / tw);
      const endTile = Math.floor((this.camX + v.w + 4) / tw);
      for (let ti = startTile; ti <= endTile; ti++) {
        c.drawImage(map, ti * tw, 0, tw, L.h);
      }
    } else {
      const bx = clamp(this.camX - 3, 0, L.w - 1), by = clamp(this.camY - 3, 0, L.h - 1);
      const bw = min(L.w - bx, v.w + 6), bh = min(L.h - by, v.h + 6);
      if (bw > 0 && bh > 0) {
        c.drawImage(map, bx / L.w * map.width, by / L.h * map.height, bw / L.w * map.width, bh / L.h * map.height, bx, by, bw, bh);
      }
    }
    c.fillStyle = (run.area === 1 || run.area === 10) ? '#0012222c' : '#09090d1c';
    c.fillRect(this.camX - 40, this.camY - 40, v.w + 80, v.h + 80);
    if (p.cast > 0.1) {
      c.fillStyle = 'rgba(2,4,10,' + min(0.48, p.cast) + ')';
      c.fillRect(this.camX - 40, this.camY - 40, v.w + 80, v.h + 80);
    }
    if (!prefs.reduce) this.weather(run);

    c.save();
    c.globalCompositeOperation = 'lighter';
    this.glow(p.x, p.y, 240, '#ffe4b8', 0.075);
    this.glow(p.x, p.y - 9, 98, run.hero.edge, 0.3);
    c.restore();

    for (const gem of run.gems) if (this.visible(gem.x, gem.y, 27)) this.gem(gem, t);
    for (const h of run.hazards) this.warning(h, h.x, h.y, 'circle');

    let objects = [];
    for (const e of run.foes) {
      if (!this.visible(e.x, e.y, e.boss ? 280 : 105) && !e.attack) continue;
      if (e.attack) this.warning(e.attack, e.x, e.y, e.attack.type);
      if (e.hp > 0) objects.push(e);
    }
    for (const f of run.effects) if (['trail', 'dashSmoke', 'shade', 'frost', 'smash', 'ring'].includes(f.kind)) this.ground(f, run);
    objects.push(run.dog);
    objects.sort((a, b) => a.y - b.y);
    for (const e of objects) {
      if (e === run.dog) this.familiar(run, dt);
      else this.monster(e, run);
    }

    if (aim != null && isFinite(aim)) {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(aim);
      c.setLineDash([6, 9]);
      line(c, 42, 0, run.reach + 18, 0, 1.6, '#d9ff4399');
      c.setLineDash([]);
      crystal(c, run.reach + 22, 0, 7, 4, '#fff8c8');
      c.restore();
    }

    this.player(run, dt);

    // 소이 드론 궤도
    for (const orb of run.orbits) {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(orb.a);
      for (let i = 0; i < 9; i++) {
        const a = -i * 0.059;
        c.globalAlpha = 1 - i * 0.102;
        circle(c, cos(a) * 132, sin(a) * 132, max(1, 12 - i * 1.28), '#ff5808');
      }
      c.restore();
      this.glow(orb.x, orb.y, 36, '#ff852e');
      circle(c, orb.x, orb.y, 9, '#ffc12a');
      circle(c, orb.x + 1, orb.y - 1, 5.5, '#fff3bc');
    }

    for (const b of run.bullets) if (!b.hostile && this.visible(b.x, b.y)) this.shot(b);
    for (const f of run.effects) if (f.kind === 'slash' || f.kind === 'bolt' || f.kind === 'spark' || f.kind === 'mote') this.fx(f, prefs);
    for (const b of run.bullets) if (b.hostile && this.visible(b.x, b.y)) this.shot(b);
    if (prefs.numbers !== false) for (const f of run.effects) if (f.kind === 'text') this.floating(f);

    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.fillStyle = this.shade;
    c.fillRect(0, 0, this.w, this.h);

    if (run.boss && run.boss.hp > 0 && !this.visible(run.boss.x, run.boss.y, -6)) {
      const ang = atan2(run.boss.y - v.y - v.h * 0.5, run.boss.x - v.x - v.w * 0.5);
      const d = min((this.w * 0.5 - 25) / abs(cos(ang)), (this.h * 0.5 - 92) / abs(sin(ang)));
      const x = this.w / 2 + cos(ang) * d, y = this.h / 2 + sin(ang) * d;
      circle(c, x, y, 18, '#1a0c10', areas[run.area].color, 2);
      const bm = run.area % 8;
      const bSheet = bm < 3 ? 'bosses' : 'bosses-extra';
      const bIdx = bm < 3 ? bm : (bm - 3);
      this.sprite(bSheet, bIdx, x, y + 14, 28, 1);
    }
  }

  weather(run) {
    const c = this.ctx, t = run.elapsed, m = run.area, v = this.view, L = run.layout;
    c.save();
    // 스테이지 형태별 비상 비콘 광원
    const beaconCol = areas[m]?.color || '#ff551e';
    if (L.loopX) {
      const startX = Math.floor((this.camX - 160) / 320) * 320 + 160;
      for (let x = startX; x <= this.camX + v.w + 160; x += 320) {
        this.glow(x, L.cy - L.ry, 78 + 8 * sin(t * 7 + x), beaconCol, 0.28);
        this.glow(x, L.cy + L.ry, 78 + 8 * sin(t * 7 + x + 2), beaconCol, 0.28);
      }
    } else if (L.shape === 'circle') {
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        const bx = L.cx + cos(a) * L.r, by = L.cy + sin(a) * L.r;
        if (this.visible(bx, by, 120)) this.glow(bx, by, 86 + 8 * sin(t * 6 + i), beaconCol, 0.3);
      }
    } else {
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        const bx = L.cx + sx * (L.rx - 40), by = L.cy + sy * (L.ry - 30);
        if (this.visible(bx, by, 120)) this.glow(bx, by, 88 + 9 * sin(t * 7 + by), beaconCol, 0.3);
      }
    }

    // 카메라 시야 기준 무한 래핑 낙진·불티·눈송이 파티클
    const spanW = max(W, v.w + 80), spanH = max(H, v.h + 80);
    const mod = (n, d) => ((n % d) + d) % d;
    const rise = m === 2 || m === 5 || m === 7 || m === 13 || m === 15;
    for (let i = 0; i < this.dust.length; i++) {
      const o = this.dust[i];
      const x = this.camX - 40 + mod(o.x - this.camX - t * (10 + o.s * 14) + sin(o.a + t) * 9, spanW);
      const y = this.camY - 40 + mod(o.y - this.camY + o.s * t * (rise ? -28 : 16) + cos(t * 0.9 + o.a) * 6, spanH);
      c.save();
      c.translate(x, y);
      c.rotate(o.a + t * o.s);
      c.globalAlpha = 0.42 + 0.28 * sin(t * o.s + o.a);
      c.fillStyle = o.big ? beaconCol : '#aeb5ba';
      c.fillRect(0, 0, o.s * 1.2, o.s * (m === 1 || m === 10 ? 1.2 : 2.3));
      c.restore();
    }
    c.restore();
  }

  gem(g, t) {
    const c = this.ctx, x = g.x, y = g.y + sin(g.phase + t * 4) * 2;
    if (g.hp) {
      // 응급 구급팩 드롭
      this.glow(x, y, 28, '#ff3455', 0.65);
      c.fillStyle = '#fff3f4';
      c.fillRect(x - 10, y - 9, 20, 18);
      c.strokeStyle = '#ff384e'; c.lineWidth = 2;
      c.strokeRect(x - 10, y - 9, 20, 18);
      c.fillStyle = '#ff2e46';
      c.fillRect(x - 2.5, y - 6, 5, 12);
      c.fillRect(x - 6, y - 2.5, 12, 5);
      return;
    }
    const big = g.xp >= 2;
    this.glow(x, y, big ? 18 : 13, big ? '#d4ff47' : '#3bf5c8', 0.56);
    crystal(c, x, y, big ? 6 : 4, big ? 8 : 6, big ? '#d4ff47' : '#4ef5c8');
    crystal(c, x - 0.8, y - 1.2, 1.9, 3.7, '#f5fffa');
  }

  warning(q, x, y, kind) {
    const c = this.ctx, r = q.r, t = clamp(1 - q.time / q.total, 0, 1), a = q.a || 0;
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.lineWidth = 1.7;
    const col = q.style === 'frost' ? '#70d8ff' : q.style === 'acid' ? '#b3f238' : '#ff4742';
    c.strokeStyle = col;
    c.fillStyle = col + '23';
    if (kind === 'rush') {
      const w = r * 0.83, L = q.range;
      c.fillRect(0, -w, L, w * 2);
      c.fillStyle = col + '63';
      c.fillRect(0, -w, L * t, w * 2);
      c.strokeRect(0, -w, L, w * 2);
      for (let px = L - 23; px > 40; px -= 57) {
        c.beginPath();
        c.moveTo(px - 11, -w * 0.45); c.lineTo(px, 0); c.lineTo(px - 11, w * 0.45);
        c.strokeStyle = '#ffe1b5b3'; c.stroke();
      }
    } else if (kind === 'orb' || kind === 'fan') {
      const u = kind === 'orb' ? 0 : 3;
      for (let i = -u; i <= u; i++) {
        const d = kind === 'orb' ? q.range : 325;
        line(c, 0, 0, d * cos(i * 0.24), d * sin(i * 0.24), 1.65, '#ff708388');
      }
      circle(c, 0, 0, r * (0.4 + t * 0.6), '#c7113926', col, 2);
    } else {
      const angle = kind === 'cleave' ? 1.52 : Math.PI;
      const wedge = (radius, col2, fill = true) => {
        c.beginPath();
        if (angle < Math.PI) c.moveTo(0, 0);
        c.arc(0, 0, radius, -angle, angle);
        c.closePath();
        if (fill) { c.fillStyle = col2; c.fill(); }
        else { c.strokeStyle = col2; c.stroke(); }
      };
      wedge(r, col + '25');
      wedge(r * t, col + '50');
      wedge(r, col, false);
      c.lineWidth = 1;
      wedge(r * 0.96, '#fff0bd8c', false);
      c.lineWidth = 3;
      c.beginPath();
      c.arc(0, 0, r, -angle, -angle + t * angle * 2);
      c.strokeStyle = '#ffb883';
      c.stroke();
      if (t > 0.83) wedge(r, '#ffe08a34');
    }
    c.restore();
  }

  monster(e, run) {
    const c = this.ctx, ratio = e.hp / e.maxHp, m = run.area, bm = m % 8;
    const alt = e.attack || e.charge > 0 || (e.stun > 0 && e.kind !== 4);
    const sheet = e.boss ? (bm < 3 ? 'bosses' : 'bosses-extra') : e.elite ? 'guardians' : alt ? 'leap' : 'spirits';
    const index = e.boss
      ? (bm < 3 ? (alt ? 3 : 0) + bm : (alt ? 5 : 0) + (bm - 3))
      : e.elite ? (alt ? 3 : 0) + (m % 3) : e.kind;
    let size = e.size;
    const floaty = e.kind === 3 || ((e.boss || e.elite) && m === 2);
    const frozen = e.ice > 0;
    const walkWave = frozen ? 0 : sin(e.walk);
    const bob = floaty ? sin(run.elapsed * 5 + e.uid) * 4 : abs(walkWave) * (e.boss ? 4.2 : 3.8);
    const bottom = e.y + size * (e.boss ? 0.29 : 0.32) - bob;
    const tilt = frozen ? 0 : (e.charge > 0 ? e.face * 0.16 : walkWave * (e.boss ? 0.045 : 0.075));
    const stretch = frozen ? 0 : sin(e.walk * 2) * (e.boss ? 0.025 : 0.04);
    const windScale = e.attack ? 1 + (1 - e.attack.time / e.attack.total) * 0.09 : 1;

    c.save();
    if (e.spawn > 0) {
      const k = 1 - e.spawn / (e.boss ? 0.86 : 0.35);
      circle(c, e.x, e.y, e.r * (1.58 - 0.62 * k), '#26141a60', '#ff574ea1', 1.6);
      c.globalAlpha = clamp(0.18 + 0.82 * k, 0, 1);
    }
    this.shadow(e.x, e.y + size * 0.26, size * 0.45);
    if (e.elite || e.boss) this.glow(e.x, e.y - 10, size * 0.79, e.elite ? '#ffad30' : areas[m].color, 0.33);
    if (e.attack && e.attack.time < 0.24) this.glow(e.x, e.y, size * 0.8, '#ff361e', 0.69);
    this.sprite(sheet, index, e.x, bottom, size, e.face, min(1, e.flash * 7.5), {
      rot: tilt,
      sx: (1 - stretch * 0.7) * windScale,
      sy: (1 + stretch) * windScale
    });
    if (e.ice > 0) {
      this.glow(e.x, e.y, e.r * 2.37, '#3ac4ff', 0.81);
      crystal(c, e.x, e.y - e.r * 0.42, e.r * 0.84, e.r * 1.96, '#95e8ff76');
      crystal(c, e.x + e.r * 0.7, e.y + 2, e.r * 0.45, e.r, '#c6ffface');
    }
    if (!e.boss && (e.elite || (ratio < 1 && e.kind === 4))) {
      let y = e.y - size * 0.6 - 7, w = e.elite ? 62 : 38;
      c.fillStyle = '#090810df';
      c.fillRect(e.x - w / 2 - 1, y - 1, w + 2, 6);
      c.fillStyle = e.elite ? '#ffbf57' : '#fc5d51';
      c.fillRect(e.x - w / 2, y, w * ratio, 4);
      if (e.elite) crystal(c, e.x, y - 8, 4, 6, '#ffd272');
    }
    c.restore();
  }

  familiar(run, dt = 0.016) {
    const e = run.dog, jump = e.leap > 0, h = sin(e.leap / 0.25 * PI);
    const da = this.dogAnim;
    const distMoved = hypot(e.x - da.x, e.y - da.y);
    da.x = e.x;
    da.y = e.y;
    const speed = dt > 0 ? distMoved / dt : 0;
    const moving = !jump && (speed > 22 || run.p.moving);

    if (moving) {
      // 실제 이동 속도에 비례해 10프레임 3관절 사족 보행 사이클 진행
      const rate = clamp(speed / 16, 11, 18);
      da.phase = (da.phase + dt * rate) % 10;
    }
    const idx = Math.floor(da.phase) % 10;
    if (idx !== da.idx) {
      da.prevIdx = da.idx;
      da.idx = idx;
      da.blend = 0;
    }
    da.blend = min(1, da.blend + dt / 0.042);
    const ease = da.blend * da.blend * (3 - 2 * da.blend);

    this.shadow(e.x, e.y + 8, 23 * (1 - h * 0.28));
    if (jump) {
      const rot = e.face * (0.22 - (1 - e.leap / 0.25) * 0.44);
      this.sprite('leap', 5, e.x, e.y + 12 - h * 36, 66, e.face, 0, { rot, sx: 1.1 - h * 0.05, sy: 0.94 + h * 0.12 });
    } else if (moving) {
      const c = this.ctx;
      const opt = { byHeight: true };
      c.save();
      if (ease < 0.99 && da.prevIdx !== da.idx) {
        c.globalAlpha = 1 - ease;
        this.sprite('dog-walk', da.prevIdx, e.x, e.y + 14, 62, e.face, 0, opt);
        c.globalAlpha = ease;
        this.sprite('dog-walk', da.idx, e.x, e.y + 14, 62, e.face, 0, opt);
      } else {
        this.sprite('dog-walk', da.idx, e.x, e.y + 14, 62, e.face, 0, opt);
      }
      c.restore();
    } else {
      const breath = sin(e.t * 3.8) * 0.02;
      this.sprite('spirits', 5, e.x, e.y + 12, 62, e.face, 0, { byHeight: true, sx: 1 - breath * 0.5, sy: 1 + breath });
    }
  }

  player(run, dt = 0.016) {
    const c = this.ctx, p = run.p, h = run.hero, x = p.x, y = p.y;
    const st = this.pAnim;
    const k = min(1, dt * 18);
    const kFast = min(1, dt * 26);

    this.shadow(x, y + 23, 43);
    c.save();
    c.translate(x, y + 18);
    c.scale(1, 0.49);
    circle(c, 0, 0, 39, h.edge + '26', h.color + 'e9', 2.4);
    for (let j = 0; j < 4; j++) {
      const a = run.elapsed * 1.72 + halfPi * j;
      c.beginPath();
      c.arc(0, 0, 46, a, a + 0.45);
      c.strokeStyle = '#d9ff43be';
      c.lineWidth = 2.4;
      c.stroke();
    }
    c.restore();

    const walking = p.moving && run.mode === 'battle';
    st.walkAmt = mix(st.walkAmt, walking ? 1 : 0, min(1, dt * 14));

    // 방향 전환 시 종이처럼 얇아지지 않도록 즉시 반전하되 살짝 탄성 스쿼시만 적용
    if (st.face !== p.face) {
      st.face = p.face;
      st.sx = 0.9;
      st.sy = 1.04;
    }
    const drawFace = p.face;

    // 1) 하체(다리) 애니메이션: 상체와 방향을 동일하게 고정하고 이동 중 8프레임 걷기 유지
    if (walking) {
      st.walkPhase = (st.walkPhase + dt * 11.5) % 8;
    }
    const legIdx = walking ? (Math.floor(st.walkPhase) % 8) + 1 : 0;
    if (legIdx !== st.legIdx) {
      st.prevLegIdx = st.legIdx;
      st.legIdx = legIdx;
      st.legBlend = 0;
    }
    st.legBlend = min(1, st.legBlend + dt / 0.045);
    const legEase = st.legBlend * st.legBlend * (3 - 2 * st.legBlend);

    // 2) 상체(몸통+팔+무기) 애니메이션: 하체와 한 몸처럼 밀착된 상태로 공격 모션 재생
    let attackU = 0;
    const attacking = p.anim > 0 && p.animTotal > 0;
    let upIdx = 0;
    if (attacking) {
      attackU = clamp(1 - p.anim / p.animTotal, 0, 1);
      upIdx = attackU < 0.24 ? 1 : attackU < 0.84 ? 2 : 0;
    } else if (p.cast > 0.16) {
      upIdx = p.cast > 0.45 ? 1 : 2;
    }
    if (upIdx !== st.upIdx) {
      st.prevUpIdx = st.upIdx;
      st.upIdx = upIdx;
      st.upBlend = 0;
    }
    st.upBlend = min(1, st.upBlend + dt / (attacking ? 0.038 : 0.065));
    const upEase = st.upBlend * st.upBlend * (3 - 2 * st.upBlend);

    // 상·하체가 분리되지 않도록 이동/공격 런지(lx, ly)는 전신에 공통 적용, 상체 기울기는 허리 축에서 절제되게 적용
    let targetUpLean = walking ? p.face * 0.035 : 0;
    let targetSx = 1;
    let targetSy = 1;
    let targetLx = 0;
    let targetLy = 0;

    if (attacking) {
      const aimX = cos(p.aim), aimY = sin(p.aim);
      const fin = p.step === 3 ? 1.15 : 1;
      if (attackU < 0.24) {
        const w = attackU / 0.24;
        const ew = w * w;
        targetUpLean = -p.face * 0.055 * ew * fin;
        targetLx = -aimX * 3 * ew;
        targetLy = -aimY * 2 * ew;
      } else if (attackU < 0.58) {
        const s = (attackU - 0.24) / 0.34;
        const es = 1 - pow(1 - s, 3);
        const snap = sin(s * PI);
        targetUpLean = p.face * 0.065 * es * fin;
        targetSx = 1 + 0.05 * snap * fin;
        targetSy = 1 - 0.03 * snap;
        targetLx = aimX * (6 * es * fin);
        targetLy = aimY * (3.5 * es * fin);
      } else {
        const r = (attackU - 0.58) / 0.42;
        const er = 1 - r * r * (3 - 2 * r);
        targetUpLean = p.face * 0.045 * er * fin;
        targetLx = aimX * 4 * er * fin;
        targetLy = aimY * 2.5 * er * fin;
      }
    } else if (p.cast > 0.1) {
      const pulse = sin(run.elapsed * 26) * 0.04;
      targetSx = 1.04 + pulse;
      targetSy = 1.04 - pulse;
    } else if (!walking) {
      const breath = sin(run.elapsed * 3.2) * 0.015;
      targetSx = 1 - breath * 0.5;
      targetSy = 1 + breath;
    }

    st.upLean = mix(st.upLean, targetUpLean, attacking ? kFast : k);
    st.sx = mix(st.sx, targetSx, attacking ? kFast : k);
    st.sy = mix(st.sy, targetSy, attacking ? kFast : k);
    st.lx = mix(st.lx, targetLx, attacking ? kFast : k);
    st.ly = mix(st.ly, targetLy, attacking ? kFast : k);

    // 하체 8프레임의 골반 상하 리듬에 상체를 정확히 고정 동기화
    const legPhaseRad = walking ? (st.walkPhase * (TAU / 8)) : 0;
    const cellH = 114; // 360x380 정규화 셀 높이
    const hipBob = walking ? (-11 * abs(cos(legPhaseRad)) * (cellH / 380)) : (sin(run.elapsed * 3.2) * 1.1);

    const bodyX = x + st.lx;
    const bodyBottom = y + 32 + st.ly;

    // 공격 타격 구간 상체 잔상 업데이트
    for (const g of st.ghosts) g.age += dt;
    st.ghosts = st.ghosts.filter(g => g.age < g.life);
    if (attacking && attackU > 0.22 && attackU < 0.52 && st.ghosts.length < 3) {
      const lastG = st.ghosts[st.ghosts.length - 1];
      if (!lastG || lastG.age > 0.032) {
        st.ghosts.push({
          idx: st.upIdx, x: bodyX, y: bodyBottom + hipBob,
          face: drawFace, rot: st.upLean, sx: st.sx, sy: st.sy, age: 0, life: 0.095
        });
      }
    }

    const legsSheet = run.heroId + '-legs';
    const upperSheet = run.heroId + '-upper';
    const flash = p.hit > 0.22 ? 0.55 : 0;
    const ghost = p.immune > 0 && !p.dash && !p.cast && p.hit > 0;
    const baseAlpha = ghost ? (0.73 + 0.22 * sin(run.elapsed * 58)) : 1;

    c.save();
    if (run.mode === 'fallen') {
      c.translate(x, y);
      c.rotate(-p.face * min(1, 0.82 - run.delay) * 1.48);
      c.translate(-x, -y);
    }

    if (p.dash > 0) {
      c.globalAlpha = baseAlpha;
      this.sprite(run.heroId + '-steps', 5, x, y + 28, 96, drawFace, flash, {
        byHeight: true, rot: p.face * 0.24, sx: 1.15, sy: 0.88
      });
    } else {
      // [Layer 1] 하체 — 전신 공통 좌표(bodyX, bodyBottom) 및 동일 방향(drawFace) 고정
      const legOpt = { byHeight: true, sx: st.sx, sy: st.sy };
      if (legEase < 0.99 && st.prevLegIdx !== st.legIdx) {
        c.globalAlpha = baseAlpha * (1 - legEase);
        this.sprite(legsSheet, st.prevLegIdx, bodyX, bodyBottom, cellH, drawFace, flash, legOpt);
        c.globalAlpha = baseAlpha * legEase;
        this.sprite(legsSheet, st.legIdx, bodyX, bodyBottom, cellH, drawFace, flash, legOpt);
      } else {
        c.globalAlpha = baseAlpha;
        this.sprite(legsSheet, st.legIdx, bodyX, bodyBottom, cellH, drawFace, flash, legOpt);
      }

      // [Layer 2] 상체 공격 잔상
      for (const g of st.ghosts) {
        c.save();
        c.globalAlpha = (1 - g.age / g.life) * 0.24;
        this.sprite(upperSheet, g.idx, g.x, g.y, cellH, g.face, 0.35, {
          byHeight: true, pivotY: 0.442, rot: g.rot, sx: g.sx, sy: g.sy
        });
        c.restore();
      }

      // [Layer 3] 상체 — 하체와 정확히 같은 X, 골반 높이 동기화 + 옷자락으로 연결부 덮음
      const upBottom = bodyBottom + hipBob;
      const upOpt = { byHeight: true, pivotY: 0.442, rot: st.upLean, sx: st.sx, sy: st.sy };
      if (upEase < 0.99 && st.prevUpIdx !== st.upIdx) {
        c.globalAlpha = baseAlpha * (1 - upEase);
        this.sprite(upperSheet, st.prevUpIdx, bodyX, upBottom, cellH, drawFace, flash, upOpt);
        c.globalAlpha = baseAlpha * upEase;
        this.sprite(upperSheet, st.upIdx, bodyX, upBottom, cellH, drawFace, flash, upOpt);
      } else {
        c.globalAlpha = baseAlpha;
        this.sprite(upperSheet, st.upIdx, bodyX, upBottom, cellH, drawFace, flash, upOpt);
      }
    }
    c.restore();

    if (p.ward) {
      this.glow(x, y - 13, 64, '#57abff', 0.21);
      circle(c, x, y - 15, 54, '#74bbff14', '#a4e9ffda', 1.65);
      c.beginPath();
      c.arc(x, y - 15, 50, run.elapsed * 3, run.elapsed * 3 + 1.5);
      c.lineWidth = 2;
      c.strokeStyle = '#e7fdff';
      c.stroke();
    }
  }

  shot(b) {
    const c = this.ctx;
    c.save();
    c.translate(b.x, b.y);
    c.rotate(b.a);
    if (b.hostile) {
      this.glow(0, 0, b.w * 3.1, b.color, 0.78);
      c.fillStyle = b.color + 'aa';
      c.beginPath(); c.moveTo(-b.w * 3.6, 0); c.lineTo(0, b.w); c.lineTo(0, -b.w); c.fill();
      circle(c, 0, 0, b.w, '#2b4a10', '#e8ffbd', 1.45);
      circle(c, 0, 0, b.w * 0.72, b.color);
      circle(c, 1, -1, b.w * 0.44, '#f7ffdb');
    } else if (b.kind === 'wave') {
      const z = b.w * 1.75;
      c.globalAlpha = clamp(b.left / 90, 0, 1);
      const g = c.createLinearGradient(-z, 0, z * 0.5, 0);
      g.addColorStop(0, b.color + '00');
      g.addColorStop(0.83, b.color + '98');
      g.addColorStop(1, '#feffd6');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(-z * 0.8, -z);
      c.quadraticCurveTo(z * 1.18, 0, -z * 0.8, z);
      c.quadraticCurveTo(-z * 0.18, 0, -z * 0.8, -z);
      c.fill();
      c.beginPath();
      c.moveTo(-z * 0.8, -z);
      c.quadraticCurveTo(z * 1.18, 0, -z * 0.8, z);
      c.strokeStyle = b.color;
      c.lineWidth = 2.6;
      c.stroke();
      this.glow(0, 0, z * 0.63, b.color, 0.51);
    } else {
      const color = b.color;
      this.glow(0, 0, b.w * 1.6, color, 0.84);
      const g = c.createLinearGradient(-54, 0, 20, 0);
      g.addColorStop(0, color + '00');
      g.addColorStop(0.9, color);
      g.addColorStop(1, '#fffbd2');
      c.beginPath(); c.moveTo(-55, -4); c.lineTo(13, 0); c.lineTo(-55, 4); c.closePath();
      c.fillStyle = g; c.fill();
      if (b.kind === 'knife') {
        c.rotate(halfPi);
        crystal(c, 0, -3, 4.5, 18, '#f5ffee');
        crystal(c, 0, 0, 2, 13, '#42e09b');
        line(c, -6, 11, 6, 11, 2, '#ffd470');
      } else circle(c, 0, 0, 6, '#fff5b0');
    }
    c.restore();
  }

  ground(f, run) {
    const c = this.ctx, z = f.age / f.life, remain = 1 - z;
    c.save();
    c.translate(f.x, f.y);
    if (f.kind === 'trail') {
      c.globalAlpha = remain * 0.4;
      this.sprite(run.heroId + '-steps', 5, 0, 27, 116, f.face, 0.63);
      c.rotate(f.a);
      c.globalAlpha = remain * 0.85;
      line(c, -66, -6, 30, -6, 5, f.color);
      line(c, -50, 5, 20, 5, 2.4, '#fff9eb');
      this.glow(0, 0, 58, f.color, 0.44);
    } else if (f.kind === 'shade') {
      c.globalAlpha = remain * 0.75;
      const e = f.op, bm = run.area % 8;
      const sSheet = e.boss ? (bm < 3 ? 'bosses' : 'bosses-extra') : e.elite ? 'guardians' : 'spirits';
      const sIdx = e.boss ? (bm < 3 ? bm : bm - 3) : e.elite ? (run.area % 3) : e.kind;
      this.sprite(sSheet, sIdx, -e.face * z * 14, e.size * 0.32 + z * 8, e.size, e.face, remain * 0.28);
    } else if (f.kind === 'dashSmoke') {
      c.globalAlpha = remain * 0.55;
      this.glow(0, 0, f.r * 1.8, f.color);
    } else {
      const r = f.r * (1 - (1 - z) ** 3);
      c.globalAlpha = min(1, 1.4 * remain);
      circle(c, 0, 0, r, f.color + (f.kind === 'smash' ? '43' : '0d'), f.color, remain * 5 + 0.4);
      circle(c, 0, 0, r * 0.93, null, '#fffee3a3', 1.1);
      if (f.kind === 'smash' || f.kind === 'frost') {
        const ice = f.kind === 'frost', k = ice ? 19 : 11;
        for (let j = 0; j < k; j++) {
          c.rotate(TAU / k);
          let L = r * (0.75 + 0.18 * cos(j * 77.4));
          if (ice) {
            c.beginPath(); c.moveTo(0, -L); c.lineTo(-10, -L * 0.71); c.lineTo(0, -L * 0.44); c.lineTo(10, -L * 0.71); c.closePath();
            c.fillStyle = '#d3f7ffc4'; c.fill();
            line(c, 0, -L * 0.73, 0, -L * 0.31, 1.5, '#66ceff');
          } else {
            c.beginPath(); c.moveTo(0, -r * 0.13); c.lineTo(-4, -L * 0.43); c.lineTo(3, -L * 0.65); c.lineTo(-1, -L);
            c.strokeStyle = '#ffc77a'; c.lineWidth = 1.6; c.stroke();
          }
        }
        this.glow(0, 0, r * 0.8, f.color, remain * 0.58);
      }
    }
    c.restore();
  }

  slash(f, z, reduce) {
    const c = this.ctx, fade = 1 - z, r = f.r, fin = f.strong;
    c.rotate(f.a);
    if (f.flip) c.scale(1, -1);
    const start = -f.arc * 0.5, end = start + f.arc;
    const a = start + f.arc * max(0, (z - 0.3) * 1.21), b = start + (end - start) * min(1, 0.18 + z * 2.8);

    function ribbon(R, width, offset, fill, opacity) {
      const count = fin ? 39 : 27;
      c.beginPath();
      for (let j = 0; j <= count; j++) {
        const t = j / count, ang = mix(a, b, t) + offset, at = R * (0.96 + 0.04 * t);
        const x = cos(ang) * at, y = sin(ang) * at;
        if (j === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      for (let j = count; j >= 0; j--) {
        const t = j / count, ang = mix(a, b, t) + offset;
        const at = R * (0.96 + 0.04 * t) - width * pow(max(0, sin(t * PI)), 0.73) * (0.62 + t * 0.57);
        c.lineTo(cos(ang) * at, sin(ang) * at);
      }
      c.closePath();
      c.globalAlpha = clamp(opacity, 0, 1);
      c.fillStyle = fill;
      c.fill();
    }

    const opacity = clamp(1.3 - z * 1.23, 0, 1);
    const bright = reduce ? 0.66 : 1;
    let width = clamp(r * 0.22, 18, 60) * (fin ? 1.23 : 1);
    const rad = r * (0.87 + z * 0.176);
    ribbon(rad * 1.021, width * 1.3, -0.041, f.outer, opacity * 0.68);
    ribbon(rad, width * 0.76, 0, f.color, opacity * 0.75);
    ribbon(rad * 0.993, width * 0.39, 0.036, '#fffef2', opacity * bright);
    ribbon(rad * 1.052, 2.2, -0.14, f.color, opacity * 0.9);
    ribbon(rad * 0.81, 2.4, -0.24, '#fff7ce', opacity * 0.73);
    if (!reduce) {
      c.globalCompositeOperation = 'lighter';
      ribbon(rad * 0.964, width * 1.63, -0.015, f.outer, opacity * 0.18);
      this.glow(cos(b) * rad, sin(b) * rad, 35, f.color, fade * 0.4);
      for (let j = 0; j < 6; j++) {
        const q = mix(a, b, (j + 0.37) / 6), ir = rad * (1.093 + 0.066 * cos(87 * j));
        c.beginPath();
        c.arc(0, 0, ir, q, q + 0.07 + 0.11 * z);
        c.strokeStyle = j % 2 ? '#fff7ce' : f.color;
        c.lineWidth = 1.3;
        c.stroke();
      }
    }
  }

  fx(f, prefs) {
    const c = this.ctx, z = f.age / f.life, v = 1 - z;
    c.save();
    c.translate(f.x, f.y);
    if (f.kind === 'slash') this.slash(f, z, prefs.reduce);
    if (f.kind === 'spark' || f.kind === 'mote') {
      c.globalAlpha = min(1, v * 1.35);
      if (f.kind === 'spark') {
        const g = f.age * (1 - z * 0.57);
        const x = f.vx * g, y = f.vy * g;
        c.translate(x, y);
        c.rotate(atan2(f.vy, f.vx) + halfPi);
        crystal(c, 0, 0, f.size * v, f.size * (1.1 + v * 2.34), f.color);
        if (f.size > 2.5) crystal(c, 0, 0, f.size * v * 0.51, f.size * 1.44, '#fffadf');
      } else crystal(c, 0, -z * 24, 5 * v, 8 * v, '#d0fff2');
    }
    if (f.kind === 'bolt') {
      const dx = f.tx - f.x, dy = f.ty - f.y;
      c.beginPath();
      c.moveTo(0, 0);
      for (let k = 1; k <= 8; k++) {
        const m = k / 8, u = sin(m * PI) * 21;
        c.lineTo(dx * m + u * cos(k * 24.77 + f.offset), dy * m + u * sin(k * 53.4 + f.offset));
      }
      c.lineTo(dx, dy);
      c.strokeStyle = '#9954ff';
      c.lineWidth = 9;
      c.globalAlpha = v * 0.6;
      c.stroke();
      c.strokeStyle = '#eee5ff';
      c.lineWidth = 2.42;
      c.globalAlpha = v;
      c.stroke();
      this.glow(dx, dy, 41, '#b673ff', v);
    }
    c.restore();
  }

  floating(f) {
    const c = this.ctx, z = f.age / f.life, v = 1 - z;
    const x = f.x + f.drift * z, y = f.y - (1 - v * v) * 36;
    if (!this.visible(x, y, 32)) return;
    c.save();
    c.globalAlpha = clamp(v * 2.4, 0, 1);
    c.textAlign = 'center';
    c.font = '800 ' + ((f.big ? 25 : 18) + (z < 0.13 ? 3 : 0)) + 'px "Trebuchet MS","Apple SD Gothic Neo",sans-serif';
    c.lineJoin = 'round';
    c.lineWidth = 4;
    c.strokeStyle = '#0d0e14ea';
    c.strokeText(f.text, x, y);
    c.fillStyle = f.color;
    c.fillText(f.text, x, y);
    c.restore();
  }
}
