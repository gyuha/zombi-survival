import { setIcons, icon, sigil } from './ornaments.js';
import { makeFallout } from './fallout.js';
import { heroes, areas, index, clamp, comma, prettyTime, price, meta } from './book.js';
import { readProfile, writeProfile, buy, deposit, finish } from './storage.js';
import { Run, TICK } from './engine.js';
import { Painter, preloadArt } from './paint.js';
import { AudioBus } from './sound.js';
import { GamepadController } from './gamepad.js';
import * as ui from './panels.js';

const $ = id => document.getElementById(id);
const all = q => Array.from(document.querySelectorAll(q));
const home = $('home'), field = $('field'), arena = $('arena'), screen = $('screen'), pad = $('touchpad');
const menu = all('.menu button');
const profile = readProfile(), pref = profile.prefs;
const sound = new AudioBus(pref), fallout = makeFallout($('wind')), padCtrl = new GamepadController();
const pressed = new Set(), pointer = { left: false, id: null, x: 0, y: 0 }, joystick = { id: null, x: 0, y: 0, ox: 0, oy: 0 };
const movementKeys = new Set(['ArrowUp', 'ArrowLeft', 'ArrowRight', 'ArrowDown', 'KeyW', 'KeyA', 'KeyS', 'KeyD']);
const triggers = { dash: false, ult: false };

let game = null, artist = null, assets = null, pending = false, accum = 0, last = 0, menuIndex = 0, dialog = '', stack = [], result = null, unlock = false;
let choiceStart = 0, saveDue = 0, saving = true, toastTimer = 0, alertTimer = 0, hintTimer = 0, ultTimer = 0;
let lastHud = 0, touch = matchMedia('(pointer:coarse)').matches, focusBefore = null, autoPaused = false;

const updateText = (id, value) => { let el = $(id); let s = String(value); if (el.textContent !== s) el.textContent = s; };

function animate(el, frames, time) {
  if (!pref.reduce && el.animate) {
    el.getAnimations?.().forEach(a => a.finish());
    el.animate(frames, { duration: time, easing: 'ease-out' });
  }
}

function toast(text, ms = 1800) {
  clearTimeout(toastTimer);
  const el = $('toast');
  el.hidden = false;
  el.textContent = text;
  animate(el, [{ opacity: 0, translate: '0 6px' }, { opacity: 1, translate: '0 0px' }], 160);
  toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

function showProclaim(above, title, sub, duration = 1900, bad = false) {
  clearTimeout(alertTimer);
  const el = $('proclaim');
  el.hidden = false;
  el.classList.toggle('bad', bad);
  el.firstElementChild.textContent = above;
  el.children[1].textContent = title;
  el.lastElementChild.textContent = sub;
  animate(el, [{ opacity: 0, scale: 1.06 }, { opacity: 1, scale: 1, offset: 0.15 }, { opacity: 1, offset: 0.69 }, { opacity: 0 }], duration);
  alertTimer = setTimeout(() => { el.hidden = true; }, duration);
}

function hint(text, duration = 3300) {
  clearTimeout(hintTimer);
  const el = $('hint');
  el.textContent = text;
  el.hidden = false;
  hintTimer = setTimeout(() => { el.hidden = true; }, duration);
}

function clearAlerts() {
  for (const t of [toastTimer, alertTimer, hintTimer, ultTimer]) clearTimeout(t);
  for (const k of ['hint', 'proclaim', 'strikeFx', 'toast']) $(k).hidden = true;
}

function save() {
  saveDue = 0;
  if (!writeProfile(profile) && saving) {
    saving = false;
    toast('이 브라우저에서 저장소를 사용할 수 없어 새로고침하면 기록이 사라집니다.', 5200);
  }
}

function scheduleSave() { if (!saveDue) saveDue = performance.now() + 900; }

function updateAudio() {
  for (const n of all('.audio')) {
    const label = pref.sound ? '소리 끄기' : '소리 켜기';
    n.innerHTML = icon(pref.sound ? 'sound' : 'mute');
    n.title = label + ' (M)';
    n.setAttribute('aria-label', label);
    n.setAttribute('aria-pressed', String(pref.sound));
  }
  const toggle = screen.querySelector('input[data-setting="sound"]');
  if (toggle) toggle.checked = pref.sound;
  sound.levels();
}

function resize() {
  if (artist && field.hidden === false) artist.resize(arena.clientWidth, arena.clientHeight, window.devicePixelRatio || 1);
  if (artist && game && dialog) artist.draw(game, 0, pref);
}

function updateExpand() {
  const supported = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
  for (const btn of all('.expand')) {
    btn.hidden = !supported;
    const on = !!(document.fullscreenElement || document.webkitFullscreenElement);
    btn.title = (on ? '전체 화면 종료' : '전체 화면') + ' (F)';
    btn.setAttribute('aria-label', on ? '전체 화면 종료' : '전체 화면');
    btn.innerHTML = icon(on ? 'shrink' : 'expand');
  }
}

async function fullscreen() {
  try {
    if (document.fullscreenElement || document.webkitFullscreenElement)
      await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else await (document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen).call(document.documentElement);
  } catch { toast('이 화면에서는 전체 화면 전환이 지원되지 않습니다.'); }
}

function setHero(id, withSound = true) {
  if (!Object.hasOwn(heroes, id)) return;
  if (withSound && profile.hero !== id) sound.sound('hero', id);
  profile.hero = id;
  for (const n of all('.scene')) n.classList.toggle('current', n.classList.contains(id));
  for (const n of all('.portrait')) {
    const selected = id === n.dataset.id;
    n.classList.toggle('selected', selected);
    n.setAttribute('aria-pressed', String(selected));
  }
  $('heroName').textContent = heroes[id].name;
  $('school').textContent = heroes[id].title;
  const info = document.querySelector('.who');
  info.title = heroes[id].style + ' · 생존자 정보';
  info.setAttribute('aria-label', heroes[id].name + ' · ' + heroes[id].style + ' · 생존자 정보');
  if (withSound) save();
}

function selectMenu(i, fx = true) {
  const prev = menuIndex;
  menuIndex = (i + menu.length) % menu.length;
  menu.forEach((n, j) => n.classList.toggle('chosen', menuIndex === j));
  if (prev !== menuIndex && fx) sound.sound('hover');
}

function lobbyUpdate() {
  updateText('wallet', comma(profile.balance));
  setHero(profile.hero, false);
  const info = profile.highest > 0;
  $('challenge').hidden = !info;
  if (info) $('challenge').innerHTML = icon('biohazard') + '<span>' + ui.difficultyNames[profile.challenge] + '</span>';
}

function stopInput(keepDirections = false) {
  for (const k of pressed) if (!keepDirections || !movementKeys.has(k)) pressed.delete(k);
  pointer.id = null; pointer.left = false;
  joystick.id = null; joystick.x = joystick.y = 0;
  triggers.dash = false; triggers.ult = false;
  pad.classList.remove('active');
  pad.style.left = pad.style.top = '';
  pad.firstElementChild.style.transform = '';
}

function makeScreen(id, param) {
  switch (id) {
    case 'guide': return ui.guide(param || 0);
    case 'heroInfo': return ui.heroInfo(profile);
    case 'forge': return ui.forge(profile);
    case 'log': return ui.log(profile);
    case 'record': return ui.detail(profile.history[param]);
    case 'settings': return ui.settings(profile);
    case 'challenge': return ui.challenge(profile);
    case 'pause': return ui.pause(game);
    case 'giveUp': return ui.confirmReturn(game);
    case 'choose': return ui.choices(game);
    case 'result': return ui.result(result, profile, unlock);
    default: throw Error('잘못된 화면');
  }
}

function open(id, param, replace = false) {
  if (!dialog) focusBefore = document.activeElement;
  if (!replace && dialog && dialog !== id) stack.push(dialog);
  const prior = screen.firstElementChild?.scrollTop || 0;
  dialog = id;
  stopInput(id === 'choose');
  accum = 0;
  sound.duck(!!game);
  home.inert = true; field.inert = true;
  screen.innerHTML = makeScreen(id, param);
  screen.hidden = false;
  if (replace && screen.firstElementChild) screen.firstElementChild.scrollTop = prior;
  if (id === 'choose') choiceStart = performance.now();
  padCtrl.resetNav();
  const chosen = screen.querySelector('.prime,.choice,[aria-pressed="true"],.bio.on,.level.on') || screen.querySelector('button:not(.close):enabled,input') || screen.querySelector('button');
  if (chosen) chosen.focus({ preventScroll: true });
  if (replace) screen.querySelector('.panel')?.getAnimations?.().forEach(a => a.finish());
}

function clearPanels() {
  stopInput(dialog === 'choose');
  dialog = ''; stack = [];
  screen.hidden = true; screen.innerHTML = '';
  home.inert = false; field.inert = false;
  accum = 0; last = performance.now();
  sound.duck(false); autoPaused = false;
  if (!home.hidden && focusBefore instanceof HTMLButtonElement && home.contains(focusBefore)) focusBefore.focus({ preventScroll: true });
  focusBefore = null;
}

function close() {
  if (dialog === 'choose' || !dialog) return;
  if (dialog === 'result') { toHome(); return; }
  if (dialog === 'pause') { resume(); return; }
  const lastId = stack.pop();
  if (lastId) { open(lastId, 0, true); return; }
  clearPanels();
}

function pause(automatic = false) {
  if (!game || game.mode !== 'battle' || dialog) return;
  autoPaused = automatic;
  open('pause');
}

function resume() {
  if (!game || game.mode !== 'battle') return;
  if (autoPaused) game.p.immune = Math.max(game.p.immune, 0.54);
  clearPanels();
  sound.enable();
  updateHud();
}

function toHome() {
  if (pending) return;
  clearAlerts(); clearPanels(); game = null;
  field.hidden = true; home.hidden = false;
  selectMenu(0, false); lobbyUpdate(); save();
  sound.play('dusk');
}

function finishRun(outcome) {
  if (!game) return;
  const old = profile.highest;
  result = finish(profile, game.summary, outcome);
  unlock = profile.highest > old;
  save(); game = null; clearAlerts(); clearPanels();
  sound.play('dusk');
  open('result');
  if (outcome === 'win') sound.sound('win');
}

function loadAssets() {
  if (!assets) assets = preloadArt().catch(err => { assets = null; throw err; });
  return assets;
}

async function start() {
  if (pending || game) return;
  pending = true; stopInput(); clearAlerts(); $('loading').hidden = false;
  try {
    const art = await loadAssets();
    if (!artist) artist = new Painter(arena, art);
    clearPanels(); home.hidden = true; field.hidden = false; resize();
    const seed = window.crypto?.getRandomValues?.(new Uint32Array(1))[0] ?? Date.now();
    game = new Run(profile.hero, profile.upgrades, seed, profile.challenge, event);
    artist.lock = false; last = performance.now(); accum = 0;
    sound.play('battle');
    setupHud(); updateHud(); artist.draw(game, 0, pref);
    if (document.hidden) pause(true);
  } catch (error) {
    console.error('작전 준비 실패', error);
    game = null; clearPanels(); home.hidden = false; field.hidden = true;
    toast('전장 자료를 불러오지 못했습니다. 다시 시도해 주세요.', 5000);
  } finally {
    pending = false;
    $('loading').hidden = true;
  }
}

function setupHud() {
  const p = game.hero;
  $('face').className = 'face ' + game.heroId;
  updateText('heroLabel', p.name);
  $('hud').style.setProperty('--accent', p.color);
  $('ult').setAttribute('aria-label', '필살기 ' + p.ultimate);
  $('ult').title = p.ultimate + ' (E)';
  $('strikeFx').firstElementChild.className = 'cinema ' + game.heroId;
  $('strikeFx').lastElementChild.textContent = p.ultimate;
  updateSkills();
}

function updateSkills() {
  if (!game) return;
  $('skills').innerHTML = game.owned.map(k => {
    const a = index[k];
    return '<span class="' + (a.needs ? 'awaken' : '') + '" title="' + a.name + '">' + sigil(a.icon) + (a.max > 1 ? '<em>' + game.skills[k] + '</em>' : '') + '</span>';
  }).join('');
}

function updateHud() {
  const g = game; if (!g) return;
  const p = g.p, a = areas[g.area], boss = g.boss?.hp > 0;
  updateText('rank', 'Lv. ' + g.level);
  updateText('hpNum', p.hp + ' / ' + p.maxHp);
  const bar = (el, k) => { el.style.transform = 'scaleX(' + clamp(k, 0, 1) + ')'; };
  bar($('hpFill'), p.hp / p.maxHp);
  bar($('hpTrail'), p.hp / p.maxHp);
  bar($('xpFill'), g.xp / g.need);
  updateText('killNum', comma(g.kills));
  updateText('creditNum', comma(g.credits));
  updateText('stageName', 'SECTOR ' + String(g.area + 1).padStart(2, '0') + ' · ' + a.title);
  $('time').hidden = !!boss;
  $('stageProgress').hidden = !!boss;
  $('bossBar').hidden = !boss;
  if (boss) {
    const el = $('bossBar').firstElementChild;
    if (el.textContent !== a.boss) el.textContent = a.boss;
    bar($('bossBar').querySelector('b'), g.boss.hp / g.boss.maxHp);
  } else {
    updateText('time', prettyTime(Math.ceil(g.remaining)));
    bar($('stageProgress').firstElementChild, g.remaining / a.time);
  }
  $('combo').hidden = g.combo < 4 || g.comboTime <= 0;
  if (!$('combo').hidden) {
    $('combo').firstElementChild.textContent = comma(g.combo);
    bar($('combo').lastElementChild, g.comboTime / 2.8);
  }
  const charge = (id, percent, text) => {
    const b = $(id), ready = percent >= 1;
    b.classList.toggle('ready', ready);
    b.style.setProperty('--power', Math.floor(clamp(percent, 0, 1) * 100) + '%');
    b.querySelector('b').textContent = ready ? '' : text;
    b.setAttribute('aria-disabled', String(!ready));
  };
  charge('dash', 1 - p.dashCD / p.dashMax, p.dashCD.toFixed(1));
  charge('ult', p.ult / 100, Math.floor(p.ult) + '%');
  $('danger').style.opacity = pref.reduce
    ? (p.hp < p.maxHp * 0.25 ? 0.16 : 0)
    : Math.min(0.76, p.hit * 1.65 + (p.hp <= p.maxHp * 0.25 ? 0.24 + 0.08 * Math.sin(g.elapsed * 6) : 0));
}

function event(id, value) {
  sound.sound(id, value);
  const haptic = pref.shake && !pref.reduce;
  switch (id) {
    case 'area':
      showProclaim('SECTOR ' + String(value + 1).padStart(2, '0'), areas[value].title, value === 0 ? '' : areas[value].scene, 2000);
      if (value === 0) hint(
        padCtrl.active ? 'L스틱 이동 · R스틱 수동 조준 · A/RT 회피 · Y/LT 필살기'
          : touch ? '드래그로 이동 · 회피로 돌파 · 가까운 감염체 자동 공격'
          : 'WASD 이동  ·  Space 회피  ·  E 필살기  ·  자동 공격',
        5600
      );
      break;
    case 'guardian': hint('변이 정예 출현  ·  ' + areas[value].guardian, 1640); padCtrl.rumble(110, 0.3, 0.25, haptic); break;
    case 'boss': showProclaim('위험 경보 · 우두머리 출현', areas[value].boss, areas[value].intro, 1810, true); padCtrl.rumble(260, 0.65, 0.5, haptic); break;
    case 'rage': hint(areas[value].boss + '의 폭주가 시작됩니다!', 1630); padCtrl.rumble(200, 0.55, 0.4, haptic); break;
    case 'clear': showProclaim('SECTOR CLEARED', areas[value].boss + ' 격파', '', 1460); padCtrl.rumble(180, 0.45, 0.35, haptic); break;
    case 'credits': deposit(profile, value); scheduleSave(); break;
    case 'horde': hint('감염체 무리가 사방에서 몰려옵니다!', 1350); break;
    case 'ready': hint(padCtrl.active ? heroes[profile.hero].ultimate + ' 준비 완료  ·  Y / LT' : touch ? '필살기를 사용할 수 있습니다' : heroes[profile.hero].ultimate + ' 준비 완료  ·  E', 1990); break;
    case 'revive': showProclaim('자동 제세동기', '긴급 소생', '3초 동안 무적', 1700); padCtrl.rumble(220, 0.5, 0.4, haptic); break;
    case 'hurt': padCtrl.rumble(140, 0.7, 0.55, haptic); break;
    case 'slash': if (value?.fin && value?.count) padCtrl.rumble(55, 0.22, 0.14, haptic); break;
    case 'smash': if (value) padCtrl.rumble(160, 0.5, 0.4, haptic); break;
    case 'burst': padCtrl.rumble(140, 0.65, 0.5, haptic); break;
    case 'level': case 'prize': case 'reroll':
      clearAlerts(); updateHud(); open('choose', 0, id === 'reroll'); save(); break;
    case 'learn': updateSkills(); break;
    case 'ultimate': {
      if (pref.reduce) break;
      const f = $('strikeFx');
      f.hidden = false;
      animate(f, [{ opacity: 0, translate: '-4% 0' }, { opacity: 1, translate: '0 0', offset: 0.27 }, { opacity: 1, offset: 0.62 }, { opacity: 0, translate: '4% 0' }], 615);
      clearTimeout(ultTimer);
      ultTimer = setTimeout(() => { f.hidden = true; }, 610);
      break;
    }
    case 'magnet': hint('흩어진 바이오 코어가 회수됩니다', 1300); break;
    case 'end': finishRun(value); break;
  }
}

function act(name, raw) {
  if (pending || !name) return;
  const n = Number(raw);
  if (name !== 'audio' && name !== 'select' && name !== 'hero') sound.sound('click');
  switch (name) {
    case 'start': open('challenge'); break;
    case 'hero':
      if (profile.hero === raw) open('heroInfo'); else setHero(raw);
      break;
    case 'pickHero': setHero(raw); close(); break;
    case 'pause': pause(); break;
    case 'resume': resume(); break;
    case 'return': finishRun('back'); break;
    case 'home': toHome(); break;
    case 'expand': fullscreen(); break;
    case 'audio': pref.sound = !pref.sound; updateAudio(); sound.sound('click'); save(); break;
    case 'close': close(); break;
    case 'buy': {
      const lv = profile.upgrades[raw] || 0, rule = meta.find(a => a.id === raw);
      if (buy(profile, raw)) {
        sound.sound('forge'); save(); lobbyUpdate(); open('forge', 0, true);
        const btn = screen.querySelector('[data-id="' + raw + '"]');
        if (!btn.disabled) btn.focus({ preventScroll: true });
        toast(rule.name + ' 개조 · ' + (lv + 1) + '단계');
      } else toast('스크랩이 ' + comma(price(raw, lv) - profile.balance) + ' 부족합니다.');
      break;
    }
    case 'difficulty':
      if (n <= profile.highest) { profile.challenge = n; lobbyUpdate(); save(); start(); }
      break;
    case 'select':
      if (game && dialog === 'choose' && performance.now() - choiceStart > 175) {
        if (game.choose(n)) { clearPanels(); updateHud(); save(); }
      }
      break;
    case 'reroll': if (game && performance.now() - choiceStart > 175) game.reroll(); break;
    case 'guide': open(name, n || 0, dialog === name); break;
    case 'record': open(name, n); break;
    case 'log': if (dialog === 'record') close(); else open('log'); break;
    case 'settings': case 'challenge': case 'forge': case 'heroInfo': case 'giveUp': open(name); break;
  }
}

function updateGamepadUi(active) {
  document.body.classList.toggle('gamepad', active);
  const dashKbd = $('dash')?.querySelector('kbd');
  const ultKbd = $('ult')?.querySelector('kbd');
  if (dashKbd) dashKbd.textContent = active ? 'A / RT' : 'Space';
  if (ultKbd) ultKbd.textContent = active ? 'Y / LT' : 'E';
  const tips = $('keytips');
  if (tips) {
    tips.innerHTML = active
      ? '<span><kbd>L</kbd> 메뉴 이동</span><span><kbd>A</kbd> 선택</span><span><kbd>LB</kbd><kbd>RB</kbd> 생존자 전환</span><span><kbd>B</kbd> 뒤로</span>'
      : '<span><kbd>↑</kbd><kbd>↓</kbd> 메뉴 이동</span><span><kbd>↵</kbd> 선택</span><span><kbd>←</kbd><kbd>→</kbd> 생존자 전환</span>';
  }
}

window.addEventListener('gamepadconnected', e => {
  padCtrl.active = true;
  updateGamepadUi(true);
  const name = (e.gamepad?.id || '컨트롤러').split('(')[0].trim();
  toast('게임패드 연결됨 · ' + name, 2400);
});

window.addEventListener('gamepaddisconnected', () => {
  if (!padCtrl.getPad()) {
    padCtrl.active = false;
    updateGamepadUi(false);
    toast('게임패드 연결 해제됨', 1800);
  }
});

function handleGamepad(gp) {
  if (!gp.anyPress && !padCtrl.connected) return;
  if (gp.anyPress) {
    updateTouch(false);
    if (!document.body.classList.contains('gamepad')) updateGamepadUi(true);
    if (!sound.ctx || sound.ctx.state === 'suspended') sound.enable();
  }
  if (pending) return;

  if (dialog) {
    if (gp.cancel || (gp.pause && dialog === 'pause')) { close(); return; }
    if (dialog === 'guide' && (gp.tabL || gp.tabR)) {
      const tabBtns = Array.from(screen.querySelectorAll('.tabs button'));
      const cur = tabBtns.findIndex(b => b.getAttribute('aria-pressed') === 'true');
      if (tabBtns.length) {
        const next = (cur + (gp.tabR ? 1 : -1) + tabBtns.length) % tabBtns.length;
        act('guide', next);
      }
      return;
    }
    if (dialog === 'choose') {
      const cards = all('.choice');
      const dir = gp.navX || gp.navY || (gp.tabR ? 1 : gp.tabL ? -1 : 0);
      if (dir) cycleFocus(cards, dir < 0 ? -1 : 1, true);
      if (gp.confirm) {
        const target = cards.includes(document.activeElement) ? document.activeElement : cards[0];
        target?.click();
      }
      if (gp.reroll) act('reroll');
      return;
    }
    const activeEl = document.activeElement;
    if (activeEl?.type === 'range' && gp.navX) {
      activeEl.value = String(clamp(Number(activeEl.value) + gp.navX * 5, 0, 100));
      activeEl.dispatchEvent(new Event('input', { bubbles: true }));
      if (activeEl.dataset.setting === 'fx') sound.sound('click');
      return;
    }
    if (gp.navY || gp.navX) {
      cycleFocus(Array.from(screen.querySelectorAll('button:enabled:not(.close),input:enabled')), (gp.navY || gp.navX) < 0 ? -1 : 1, true);
    }
    if (gp.confirm) {
      if (activeEl?.type === 'checkbox') {
        activeEl.checked = !activeEl.checked;
        activeEl.dispatchEvent(new Event('input', { bubbles: true }));
      } else activeEl?.click();
    }
    return;
  }

  if (!game && !home.hidden) {
    if (gp.navY) {
      selectMenu(menuIndex + gp.navY);
      menu[menuIndex].focus();
    }
    if (gp.navX || gp.tabL || gp.tabR) {
      setHero(profile.hero === 'ranger' ? 'breaker' : 'ranger');
      if (document.activeElement instanceof HTMLButtonElement) menu[menuIndex].focus();
    }
    if (gp.confirm) menu[menuIndex].click();
    return;
  }

  if (!game) return;
  if (gp.pause) { pause(); return; }
  if (gp.dash) useAction('dash');
  if (gp.ult) useAction('ult');
}

function inputs(gp = padCtrl.state) {
  const held = (...keys) => keys.some(k => pressed.has(k)) ? 1 : 0;
  const x = clamp(held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft') + joystick.x + gp.x, -1, 1);
  const y = clamp(held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp') + joystick.y + gp.y, -1, 1);
  const aim = pointer.left && artist ? artist.pointAngle(game.p, pointer.x, pointer.y) : gp.aim;
  return { x, y, aim, dash: triggers.dash, ult: triggers.ult };
}

function useAction(name) {
  if (!game || game.mode !== 'battle' || dialog) return;
  if (name === 'ult' && game.p.ult < 100) { hint('필살기 충전 중 · ' + Math.floor(game.p.ult) + '%', 875); return; }
  if (name === 'dash' && game.p.dashCD > 0.115) return;
  triggers[name] = true;
}

function updateTouch(flag) {
  if (touch === flag) return;
  touch = flag;
  document.body.classList.toggle('touch', touch);
}

function handleStick(e) {
  const dx = e.clientX - joystick.ox, dy = e.clientY - joystick.oy, len = Math.hypot(dx, dy), mult = Math.max(1, len / 37);
  joystick.x = dx / (37 * mult);
  joystick.y = dy / (37 * mult);
  pad.firstElementChild.style.transform = 'translate(' + dx / mult + 'px,' + dy / mult + 'px)';
}

function endPointer(e) {
  if (e.pointerId === pointer.id) { pointer.left = false; pointer.id = null; }
  if (e.pointerId === joystick.id) {
    joystick.x = joystick.y = 0; joystick.id = null;
    pad.classList.remove('active'); pad.style.left = pad.style.top = '';
    pad.firstElementChild.style.transform = '';
  }
}

arena.addEventListener('pointerdown', e => {
  if (!game || game.mode !== 'battle' || dialog) return;
  e.preventDefault();
  if (e.button === 2) { useAction('dash'); return; }
  if (e.button !== 0) return;
  arena.setPointerCapture?.(e.pointerId);
  if (e.pointerType === 'mouse') {
    Object.assign(pointer, { left: true, id: e.pointerId, x: e.clientX, y: e.clientY });
  } else if (joystick.id == null) {
    Object.assign(joystick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 });
    pad.classList.add('active'); pad.style.left = e.clientX + 'px'; pad.style.top = e.clientY + 'px';
    handleStick(e);
  }
});

arena.addEventListener('pointermove', e => {
  if (joystick.id === e.pointerId) handleStick(e);
  if (pointer.id === e.pointerId) { pointer.x = e.clientX; pointer.y = e.clientY; }
});

for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) arena.addEventListener(type, endPointer);
field.addEventListener('contextmenu', e => e.preventDefault());

document.addEventListener('pointerdown', e => {
  updateTouch(e.pointerType !== 'mouse');
  if (!sound.ctx || sound.ctx.state === 'suspended') sound.enable();
  const b = e.target.closest('button[data-power]');
  if (b) { e.preventDefault(); useAction(b.dataset.power); }
}, true);

document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (b && !b.disabled) {
    if (b.dataset.power) { if (e.detail === 0) useAction(b.dataset.power); b.blur(); }
    else act(b.dataset.act, b.dataset.id);
  } else if (e.target === screen && dialog !== 'choose' && dialog !== 'result') close();
});

screen.addEventListener('input', e => {
  const id = e.target.dataset.setting; if (!id || !(id in pref)) return;
  if (e.target.type === 'range') { pref[id] = Number(e.target.value); e.target.nextElementSibling.textContent = pref[id] + '%'; }
  else pref[id] = e.target.checked;
  updateAudio(); save();
});

screen.addEventListener('change', e => { if (e.target.dataset.setting === 'fx') sound.sound('click'); });

menu.forEach((b, i) => {
  b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !dialog) selectMenu(i); });
  b.addEventListener('focus', () => { if (!dialog) selectMenu(i, false); });
});

function cycleFocus(items, d, fx = false) {
  if (!items.length) return;
  const i = items.indexOf(document.activeElement);
  const next = items[i < 0 ? (d < 0 ? items.length - 1 : 0) : (i + d + items.length) % items.length];
  if (next) {
    if (fx && next !== document.activeElement) sound.sound('hover');
    next.focus({ preventScroll: true });
    next.scrollIntoView?.({ block: 'nearest' });
  }
}

document.addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || pending) return;
  if (padCtrl.active) { padCtrl.active = false; updateGamepadUi(false); }
  const k = e.code;
  if (!sound.ctx || sound.ctx.state === 'suspended') sound.enable();
  if (k === 'KeyM' && !e.repeat) { act('audio'); return; }
  if (k === 'KeyF' && !e.repeat) { act('expand'); return; }
  if (dialog) {
    if (k === 'Escape' || (k === 'KeyP' && dialog === 'pause')) {
      e.preventDefault(); if (!e.repeat) close(); return;
    }
    if (k === 'Tab') {
      e.preventDefault();
      cycleFocus(Array.from(screen.querySelectorAll('button:enabled,input:enabled')), e.shiftKey ? -1 : 1);
      return;
    }
    if (dialog === 'choose') {
      if (k === 'Enter' || k === 'Space') {
        e.preventDefault();
        if (k === 'Enter' && !e.repeat) document.activeElement?.click();
        return;
      }
      if (e.repeat) return;
      if (/^(Digit|Numpad)[1-3]$/.test(k)) act('select', k.slice(-1) - 1);
      if (k === 'KeyR') act('reroll');
      if (k.startsWith('Arrow')) {
        e.preventDefault();
        cycleFocus(all('.choice'), ['ArrowLeft', 'ArrowUp'].includes(k) ? -1 : 1);
      }
    } else if (k.startsWith('Arrow') && e.target.type !== 'range') {
      e.preventDefault();
      cycleFocus(Array.from(screen.querySelectorAll('button:enabled:not(.close),input:enabled')), ['ArrowLeft', 'ArrowUp'].includes(k) ? -1 : 1);
    }
    return;
  }
  if (!game && !home.hidden) {
    if (k === 'ArrowUp' || k === 'ArrowDown' || k === 'KeyW' || k === 'KeyS') {
      e.preventDefault();
      selectMenu(menuIndex + (k === 'ArrowUp' || k === 'KeyW' ? -1 : 1));
      menu[menuIndex].focus();
      return;
    }
    if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'KeyA' || k === 'KeyD') {
      e.preventDefault();
      if (!e.repeat) setHero(profile.hero === 'ranger' ? 'breaker' : 'ranger');
      if (document.activeElement instanceof HTMLButtonElement) menu[menuIndex].focus();
      return;
    }
    if (k === 'Enter' || k === 'Space') {
      if (e.target instanceof HTMLButtonElement && !menu.includes(e.target)) return;
      e.preventDefault();
      if (!e.repeat) menu[menuIndex].click();
    }
    return;
  }
  if (!game) return;
  if (movementKeys.has(k) || ['Space', 'KeyE', 'Escape', 'KeyP', 'ShiftLeft', 'ShiftRight', 'KeyQ'].includes(k)) {
    e.preventDefault();
    if (e.repeat) return;
    pressed.add(k);
    if (k === 'Escape' || k === 'KeyP') pause();
    if (k === 'Space' || k.startsWith('Shift')) useAction('dash');
    if (k === 'KeyE' || k === 'KeyQ') useAction('ult');
  }
});

document.addEventListener('keyup', e => pressed.delete(e.code));

function suspend() {
  stopInput(); pause(true);
  if (saveDue) save();
  if (document.hidden) sound.ctx?.suspend().catch(() => {});
}

window.addEventListener('blur', suspend);
window.addEventListener('pagehide', suspend);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) suspend();
  else { last = performance.now(); accum = 0; sound.ctx?.resume().catch(() => {}); }
});
window.addEventListener('resize', resize);
document.addEventListener('fullscreenchange', updateExpand);
document.addEventListener('webkitfullscreenchange', updateExpand);

function frame(t) {
  requestAnimationFrame(frame);
  if (document.hidden) return;
  const dt = Math.min(0.12, Math.max(0, (t - last) / 1000));
  last = t;
  const gp = padCtrl.poll(t);
  handleGamepad(gp);
  if (saveDue && t >= saveDue) save();
  if (!home.hidden && !dialog) { fallout(t, pref.reduce); return; }
  if (!game || dialog || !artist || pending) return;
  accum += dt;
  const input = inputs(gp);
  for (let i = 0; i < 8 && game && !dialog && accum >= TICK; i++) {
    accum -= TICK;
    const canRead = game.freeze <= 0 && game.mode === 'battle';
    game.tick(input);
    if (canRead) {
      if (game && input.dash && game.p.dashCD > 0 && game.p.dashCD <= 0.115) triggers.dash = true;
      else triggers.dash = false;
      triggers.ult = false;
      input.dash = triggers.dash;
      input.ult = false;
    }
  }
  if (game) {
    artist.draw(game, dt, pref, input.aim);
    if (t - lastHud >= 32 || dialog) { lastHud = t; updateHud(); }
  }
}

setIcons();
lobbyUpdate();
updateAudio();
updateExpand();
document.body.classList.toggle('touch', touch);
requestAnimationFrame(frame);
if ('requestIdleCallback' in window) requestIdleCallback(() => loadAssets().catch(() => {}), { timeout: 1200 });
else setTimeout(() => loadAssets().catch(() => {}), 400);
