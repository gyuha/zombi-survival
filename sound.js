// Web Audio 기반 좀비 서바이벌 절차적 BGM 및 타격/전술 효과음 엔진
export class AudioBus {
  constructor(prefs) {
    this.prefs = prefs;
    this.ctx = null;
    this.times = {};
    this.playing = '';
    this.scene = 'dusk';
    this.damped = false;
    this.bgmTimer = null;
    this.bgmStep = 0;
  }

  enable() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      try {
        const c = this.ctx = new AudioCtx();
        const sum = c.createDynamicsCompressor();
        sum.threshold.value = -12;
        sum.knee.value = 12;
        sum.ratio.value = 5;
        sum.attack.value = 0.006;
        sum.release.value = 0.2;
        this.output = c.createGain();
        this.output.connect(sum);
        sum.connect(c.destination);
        this.music = c.createGain();
        this.music.connect(this.output);
        this.sfx = c.createGain();
        this.sfx.connect(this.output);
        this.white = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
        const data = this.white.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        this.levels(true);
      } catch {
        this.ctx = null;
        return;
      }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    if (!this.playing) this.play(this.scene);
  }

  levels(initial = false) {
    const c = this.ctx;
    if (!c) return;
    const set = (n, v) => initial ? (n.gain.value = v) : n.gain.setTargetAtTime(v, c.currentTime, 0.045);
    set(this.output, this.prefs.sound ? 0.94 : 0);
    set(this.music, (this.damped ? 0.22 : 0.65) * this.prefs.music * 0.01);
    set(this.sfx, this.prefs.fx * 0.01);
  }

  duck(flag) {
    this.damped = flag;
    this.levels();
  }

  // 다크 서바이벌 절차적 BGM (로비: 저음 드론 + 펄스 / 전투: 다크 신스 베이스 + 타격 리듬)
  play(scene) {
    this.scene = scene;
    const c = this.ctx;
    if (!c) return;
    if (this.playing === scene && this.bgmTimer) return;
    this.playing = scene;
    if (this.bgmTimer) clearInterval(this.bgmTimer);
    this.bgmStep = 0;

    const tempoMs = scene === 'battle' ? 215 : 480;
    const lobbyNotes = [55, 55, 65.41, 51.91, 55, 49, 58.27, 51.91];
    const battleBass = [55, 55, 65.41, 55, 73.42, 55, 61.74, 51.91];

    const tick = () => {
      if (!this.ctx || this.ctx.state !== 'running' || !this.prefs.sound || !this.prefs.music) return;
      const t = this.ctx.currentTime;
      const step = this.bgmStep++;

      if (this.scene === 'battle') {
        const freq = battleBass[step % battleBass.length];
        // 다크 펄스 베이스
        const o = this.ctx.createOscillator();
        const f = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(freq, t);
        f.type = 'lowpass';
        f.frequency.setValueAtTime(step % 4 === 0 ? 340 : 190, t);
        f.frequency.exponentialRampToValueAtTime(95, t + 0.19);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.16, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
        o.connect(f); f.connect(g); g.connect(this.music);
        o.start(t); o.stop(t + 0.21);

        // 산업적 킥 & 하이햇
        if (step % 4 === 0 || step % 8 === 6) {
          const ko = this.ctx.createOscillator(), kg = this.ctx.createGain();
          ko.type = 'sine';
          ko.frequency.setValueAtTime(115, t);
          ko.frequency.exponentialRampToValueAtTime(34, t + 0.12);
          kg.gain.setValueAtTime(0.24, t);
          kg.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
          ko.connect(kg); kg.connect(this.music);
          ko.start(t); ko.stop(t + 0.15);
        }
        if (step % 2 === 1) {
          const n = this.ctx.createBufferSource(), nf = this.ctx.createBiquadFilter(), ng = this.ctx.createGain();
          n.buffer = this.white;
          nf.type = 'highpass'; nf.frequency.value = 5400;
          ng.gain.setValueAtTime(0.032, t);
          ng.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
          n.connect(nf); nf.connect(ng); ng.connect(this.music);
          n.start(t, Math.random()); n.stop(t + 0.05);
        }
      } else {
        // 로비: 음산한 아포칼립스 앰비언트 패드
        if (step % 2 === 0) {
          const freq = lobbyNotes[(step / 2) % lobbyNotes.length];
          const o = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
          o.type = 'triangle';
          o.frequency.setValueAtTime(freq, t);
          f.type = 'lowpass'; f.frequency.value = 210;
          g.gain.setValueAtTime(0.001, t);
          g.gain.linearRampToValueAtTime(0.14, t + 0.35);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.94);
          o.connect(f); f.connect(g); g.connect(this.music);
          o.start(t); o.stop(t + 0.96);
        }
        if (step % 8 === 0) {
          const p = this.ctx.createOscillator(), pg = this.ctx.createGain();
          p.type = 'sine';
          p.frequency.setValueAtTime(440, t);
          p.frequency.exponentialRampToValueAtTime(432, t + 0.8);
          pg.gain.setValueAtTime(0.001, t);
          pg.gain.linearRampToValueAtTime(0.025, t + 0.15);
          pg.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
          p.connect(pg); pg.connect(this.music);
          p.start(t); p.stop(t + 0.9);
        }
      }
    };

    tick();
    this.bgmTimer = setInterval(tick, tempoMs);
  }

  tone(hz, end, sec, amp, wave = 'sine', when = 0) {
    const c = this.ctx, t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
    o.type = wave;
    o.frequency.setValueAtTime(hz, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(10, end), t + sec);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(amp, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + sec);
    o.connect(g); g.connect(this.sfx);
    o.start(t); o.stop(t + sec + 0.015);
  }

  hiss(hz, end, sec, amp, q = 1, when = 0, attack = 0.012) {
    const c = this.ctx, t = c.currentTime + when, n = c.createBufferSource(), g = c.createGain(), fl = c.createBiquadFilter();
    n.buffer = this.white;
    fl.type = 'bandpass';
    fl.Q.value = q;
    fl.frequency.setValueAtTime(hz, t);
    fl.frequency.exponentialRampToValueAtTime(Math.max(20, end), t + sec);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(amp, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + sec);
    n.connect(fl); fl.connect(g); g.connect(this.sfx);
    n.start(t, Math.random()); n.stop(t + sec + 0.02);
  }

  chime(hz, amp = 0.14, when = 0) {
    this.tone(hz, hz * 0.994, 0.48, amp, 'triangle', when);
    this.tone(hz * 2, hz * 1.99, 0.22, amp * 0.28, 'sine', when);
  }

  sound(id, value) {
    const c = this.ctx;
    if (!c || !this.prefs.sound || !this.prefs.fx || c.state === 'closed') return;
    const t = c.currentTime;
    const interval = { hover: 0.075, drop: 0.09, cut: 0.08, smash: 0.12, heal: 0.25, slash: 0.08, ready: 0.5 }[id] || 0.036;
    if (t - (this.times[id] ?? -2) < interval) return;
    this.times[id] = t;
    const d = Math.random() * 0.2 + 0.92;

    switch (id) {
      case 'hover': this.tone(520, 480, 0.07, 0.038, 'triangle'); break;
      case 'click': this.tone(620, 440, 0.08, 0.08, 'triangle'); this.tone(170, 72, 0.12, 0.09); break;
      case 'hero': this.hiss(800, 2600, 0.22, 0.2); this.chime(value === 'ranger' ? 740 : 554, 0.11, 0.06); break;
      case 'forge': this.hiss(4800, 900, 0.2, 0.34); this.tone(240, 68, 0.24, 0.26); this.chime(988, 0.14); this.chime(1318, 0.11, 0.11); break;
      case 'drop': this.tone(1046 * d, 1568 * d, 0.085, 0.04, 'sine'); break;
      case 'dash': this.hiss(380, 3400, 0.21, 0.55, 0.8, 0, 0.02); this.tone(140, 42, 0.18, 0.18); break;
      case 'slash': {
        const fin = value?.fin;
        this.hiss(480 * d, fin ? 3600 : 2600, 0.14, fin ? 0.44 : 0.29, 0.72, 0, 0.018);
        this.hiss(3800 * d, 320, 0.16, fin ? 0.4 : 0.25, 1.1, 0.038, 0.01);
        this.tone(fin ? 145 : 175, 48, 0.14, 0.12, 'sawtooth', 0.02);
        if (value?.count) {
          this.hiss(1450, 210, 0.11, 0.45, 1.1, 0.042);
          this.tone(205 * d, 42, 0.13, 0.24, 'triangle', 0.048);
        }
        break;
      }
      case 'cut': this.hiss(2100 * d, 380, 0.09, 0.24); this.tone(260, 70, 0.1, 0.12, 'triangle'); break;
      case 'warning': case 'warn': this.tone(180, 340, 0.36, 0.13, 'sawtooth'); this.tone(92, 165, 0.3, 0.1); break;
      case 'smash': this.hiss(780, 95, 0.52, value ? 0.72 : 0.38, 0.55); this.tone(110, 32, 0.45, value ? 0.52 : 0.25); break;
      case 'hurt': this.hiss(1300, 170, 0.22, 0.5, 0.5); this.tone(175, 40, 0.32, 0.32, 'sawtooth'); break;
      case 'heal': this.chime(660, 0.09); this.chime(880, 0.085, 0.07); break;
      case 'block': case 'ice': this.hiss(7800, 1900, 0.45, 0.22, 2.4); for (let i = 0; i < 5; i++) this.tone(1600 + i * 120, 880 + i * 240, 0.22, 0.03, 'sine', i * 0.025); break;
      case 'light': this.hiss(9200, 420, 0.2, 0.48, 0.65); this.tone(420, 120, 0.14, 0.16, 'sawtooth'); break;
      case 'cat': this.tone(280, 520, 0.11, 0.09, 'sawtooth'); this.tone(440, 180, 0.12, 0.08, 'triangle', 0.06); break;
      case 'level': case 'prize': case 'ready':
        [523.25, 659.25, 1046.5].forEach((n, i) => this.chime(n, id === 'ready' ? 0.09 : 0.15, i * 0.09)); break;
      case 'learn': case 'reroll': this.hiss(520, 3900, 0.2, 0.16); this.chime(784, 0.08); this.chime(1174, 0.09, 0.07); break;
      case 'area': case 'horde': case 'boss': case 'rage':
        // 공습 경보 / 좀비 웨이브 저음 혼
        this.tone(110, 42, 0.85, 0.42, 'sawtooth');
        this.hiss(260, 95, 0.65, 0.52);
        if (id === 'boss' || id === 'rage') {
          this.tone(310, 440, 0.42, 0.16, 'sawtooth', 0.12);
          this.tone(440, 290, 0.52, 0.16, 'sawtooth', 0.54);
        }
        break;
      case 'ultimate': this.hiss(130, 5800, 0.65, 0.44, 0.6, 0, 0.28); this.tone(210, 1180, 0.5, 0.14, 'sawtooth'); this.tone(125, 28, 0.52, 0.38); break;
      case 'burst': this.hiss(2700 * d, 180, 0.45, 0.56, 0.68); this.tone(135, 34, 0.52, 0.34); break;
      case 'revive': case 'clear': case 'win':
        [261.63, 392, 523.25, 783.99, 1046.5].forEach((n, i) => this.chime(n, 0.19, i * 0.11));
        this.tone(92, 40, 0.8, 0.35); break;
      case 'fallen':
        this.tone(86, 22, 1.45, 0.42, 'sawtooth');
        this.hiss(1800, 65, 0.88, 0.58);
        this.chime(349.23, 0.12, 0.14);
        this.chime(261.63, 0.1, 0.46); break;
    }
  }
}
