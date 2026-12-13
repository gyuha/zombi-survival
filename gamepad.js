// HTML5 Gamepad API 컨트롤러 입력 · UI 내비게이션 · 햅틱 진동 모듈
const DEADZONE = 0.16;
const AIM_DEADZONE = 0.32;
const NAV_THRESH = 0.52;
const NAV_INITIAL_MS = 320;
const NAV_REPEAT_MS = 135;

export class GamepadController {
  constructor() {
    this.connected = false;
    this.active = false;
    this.id = '';
    this.prevButtons = [];
    this.navDir = { x: 0, y: 0 };
    this.navNext = { x: 0, y: 0 };
    this.state = {
      x: 0,
      y: 0,
      aim: null,
      navX: 0,
      navY: 0,
      confirm: false,
      cancel: false,
      dash: false,
      ult: false,
      pause: false,
      reroll: false,
      tabL: false,
      tabR: false,
      anyPress: false
    };
  }

  getPad() {
    if (!navigator.getGamepads) return null;
    const list = navigator.getGamepads();
    for (let i = 0; i < list.length; i++) {
      if (list[i] && list[i].connected) return list[i];
    }
    return null;
  }

  rumble(duration = 90, weak = 0.35, strong = 0.25, enabled = true) {
    if (!enabled || !this.active) return;
    const pad = this.getPad();
    const act = pad?.vibrationActuator;
    if (!act || typeof act.playEffect !== 'function') return;
    try {
      act.playEffect('dual-rumble', {
        startDelay: 0,
        duration,
        weakMagnitude: Math.min(1, Math.max(0, weak)),
        strongMagnitude: Math.min(1, Math.max(0, strong))
      }).catch?.(() => {});
    } catch { /* 일부 브라우저/컨트롤러 미지원 무시 */ }
  }

  resetNav(now = performance.now()) {
    this.navNext.x = now + NAV_INITIAL_MS;
    this.navNext.y = now + NAV_INITIAL_MS;
  }

  poll(now = performance.now()) {
    const s = this.state;
    s.x = 0; s.y = 0; s.aim = null;
    s.navX = 0; s.navY = 0;
    s.confirm = s.cancel = s.dash = s.ult = s.pause = s.reroll = s.tabL = s.tabR = s.anyPress = false;

    const pad = this.getPad();
    if (!pad) {
      this.connected = false;
      this.prevButtons = [];
      this.navDir.x = this.navDir.y = 0;
      return s;
    }

    this.connected = true;
    this.id = pad.id || 'Gamepad';

    const btn = i => {
      const b = pad.buttons[i];
      if (!b) return false;
      return typeof b === 'object' ? (b.pressed || b.value > 0.45) : !!b;
    };
    const just = i => btn(i) && !this.prevButtons[i];

    // 좌측 아날로그 스틱 + D-Pad 이동 (원형 데드존 적용)
    let lx = pad.axes[0] || 0;
    let ly = pad.axes[1] || 0;
    const lMag = Math.hypot(lx, ly);
    if (lMag < DEADZONE) {
      lx = 0; ly = 0;
    } else {
      const scaled = Math.min(1, (lMag - DEADZONE) / (1 - DEADZONE));
      lx = (lx / lMag) * scaled;
      ly = (ly / lMag) * scaled;
    }

    const dx = (btn(15) ? 1 : 0) - (btn(14) ? 1 : 0);
    const dy = (btn(13) ? 1 : 0) - (btn(12) ? 1 : 0);
    s.x = Math.max(-1, Math.min(1, lx + dx));
    s.y = Math.max(-1, Math.min(1, ly + dy));

    // 우측 아날로그 스틱: 트윈스틱 수동 조준 (데드존 이상 기울이면 수동 조준, 놓으면 자동 공격 복귀)
    const rx = pad.axes[2] || 0;
    const ry = pad.axes[3] || 0;
    if (Math.hypot(rx, ry) >= AIM_DEADZONE) {
      s.aim = Math.atan2(ry, rx);
    }

    // 버튼 엣지 감지 (표준 XInput / DualSense / Switch Pro 레이아웃)
    s.confirm = just(0);                                  // A / Cross
    s.cancel = just(1);                                   // B / Circle
    s.dash = just(0) || just(1) || just(5) || just(7);    // A / B / RB / RT
    s.ult = just(2) || just(3) || just(4) || just(6);     // X / Y / LB / LT
    s.pause = just(9) || just(8);                         // Start / Options / Select
    s.reroll = just(2) || just(3);                        // X / Y (카드 선택 화면 재요청)
    s.tabL = just(4);                                     // LB / L1
    s.tabR = just(5);                                     // RB / R1

    // UI 내비게이션 반복 입력 (스틱 + D-Pad)
    const rawNavX = dx !== 0 ? dx : (Math.abs(lx) > NAV_THRESH ? Math.sign(lx) : 0);
    const rawNavY = dy !== 0 ? dy : (Math.abs(ly) > NAV_THRESH ? Math.sign(ly) : 0);

    for (const [axis, raw] of [['x', rawNavX], ['y', rawNavY]]) {
      if (raw === 0) {
        this.navDir[axis] = 0;
        this.navNext[axis] = 0;
      } else if (raw !== this.navDir[axis]) {
        this.navDir[axis] = raw;
        this.navNext[axis] = now + NAV_INITIAL_MS;
        s[axis === 'x' ? 'navX' : 'navY'] = raw;
      } else if (now >= this.navNext[axis]) {
        this.navNext[axis] = now + NAV_REPEAT_MS;
        s[axis === 'x' ? 'navX' : 'navY'] = raw;
      }
    }

    let pressedNow = false;
    for (let i = 0; i < pad.buttons.length; i++) {
      const cur = btn(i);
      if (cur && !this.prevButtons[i]) pressedNow = true;
      this.prevButtons[i] = cur;
    }
    s.anyPress = pressedNow || lMag >= DEADZONE || s.aim !== null;
    if (s.anyPress) this.active = true;
    return s;
  }
}
