import { areas, meta, heroes, phases, evolutions, index, price, prettyTime, comma } from './book.js';
import { icon, sigil } from './ornaments.js';

export const difficultyNames = phases.map(d => d.name);
const resultLabel = { win: '탈출 성공', loss: '생존 실패', back: '긴급 철수' };
const coin = n => '<span class="money">' + icon('coin') + '<b>' + comma(n) + '</b></span>';
const close = '<button data-act="close" class="close" aria-label="닫기" title="닫기 (Esc)">' + icon('close') + '</button>';
const panel = (what, title, lead, inside, canClose = true, eyebrow = '') =>
  '<section class="panel ' + what + '">' + (canClose ? close : '') + '<header>' + (eyebrow ? '<div class="eyebrow">' + eyebrow + '</div>' : '') +
  '<h2 id="dialogTitle">' + title + '</h2>' + (lead ? '<p>' + lead + '</p>' : '') + '</header>' + inside + '</section>';
const btn = (act, label, prime = false, extra = '') => '<button data-act="' + act + '" class="btn ' + (prime ? 'prime' : '') + '" ' + extra + '>' + label + '</button>';
const tabs = (act, list, current) => '<div class="tabs">' + list.map((l, i) => '<button data-act="' + act + '" data-id="' + i + '" aria-pressed="' + (current === i) + '">' + l + '</button>').join('') + '</div>';
const actionRow = (...buttons) => '<footer>' + buttons.join('') + '</footer>';
const stats = items => '<div class="stats">' + items.map(([label, v]) => '<div><b>' + v + '</b><span>' + label + '</span></div>').join('') + '</div>';
const bookIcons = skills => '<div class="known">' + Object.entries(skills).filter(([id]) => id !== 'tea').map(([id, count]) =>
  '<div title="' + index[id].name + ' · ' + index[id].describe(count) + '">' + sigil(index[id].icon) + '<span>' + index[id].name + (count > 1 ? ' ' + count : '') + '</span></div>').join('') + '</div>';

export function forge(v) {
  const html = '<div class="shoplist">' + meta.map(m => {
    const l = v.upgrades[m.id] || 0, next = price(m.id, l), full = l === m.max;
    const mod = lv => ((m.step >= 0 ? '+' : '−') + Math.abs(m.step * lv) + m.unit);
    return '<button class="purchase" data-act="buy" data-id="' + m.id + '" ' + (full ? 'disabled' : '') + '>' +
      sigil(m.icon) + '<div class="shopdesc"><h3>' + m.name + ' <small>' + l + ' / ' + m.max + '</small></h3>' +
      '<span>' + m.desc + ' <em>' + mod(l) + '</em>' + (full ? '' : ' <strong>(' + mod(1) + ')</strong>') + '</span>' +
      '<div class="ticks">' + Array.from({ length: m.max }, (_, i) => '<i class="' + (l > i ? 'filled' : '') + '"></i>').join('') + '</div></div>' +
      '<div class="buyprice ' + (v.balance < next ? 'poor' : '') + '">' + (full ? '<b>최대</b>' : coin(next) + '<span>개조</span>') + '</div></button>';
  }).join('') + '</div><div class="note">두 생존자가 함께 공유하며 다음 작전에도 영구 유지됩니다.</div>';
  return panel('shop', '보급품 공방', '보유 스크랩 ' + coin(v.balance), html);
}

export function log(v) {
  const summary = stats([['총 출격', comma(v.runs)], ['탈출 성공', comma(v.wins)], ['최다 처치', comma(v.top)], ['최다 연속 처치', comma(v.best)]]);
  const list = v.history.length ? '<h3 class="section-head">최근 생존 기록</h3><div class="records">' + v.history.map((r, i) => {
    const date = new Date(r.date);
    return '<button class="record" data-act="record" data-id="' + i + '">' +
      '<span class="face ' + r.hero + '"></span><strong>' + heroes[r.hero].name + '<small>' + String(date.getMonth() + 1).padStart(2, '0') + '.' + String(date.getDate()).padStart(2, '0') + '</small></strong>' +
      '<span>' + areas[r.area].title + '<small>' + difficultyNames[r.difficulty] + ' · Lv. ' + r.level + '</small></span>' +
      '<b class="tag ' + r.outcome + '">' + resultLabel[r.outcome] + '</b>' +
      '<span>' + comma(r.kills) + ' 처치<small>' + prettyTime(r.time) + '</small></span>' + coin(r.credits) + '</button>';
  }).join('') + '</div>' : '<div class="empty">' + icon('scroll') + '<p>첫 작전을 마치면 이곳에 생존 기록이 남습니다.</p>' + btn('start', '작전 개시', true) + '</div>';
  return panel('log', '생존 기록', '누적 ' + comma(v.slain) + ' 처치 · 누적 ' + comma(v.earned) + ' 스크랩', summary + list);
}

export function detail(r) {
  return panel('detail', heroes[r.hero].name + '의 작전 기록', areas[r.area].title + ' · ' + difficultyNames[r.difficulty] + ' · ' + resultLabel[r.outcome],
    stats([['처치', comma(r.kills)], ['연속 처치', comma(r.best)], ['생존 시간', prettyTime(r.time)], ['총 피해', comma(r.damage)]]) +
    '<div class="note">Lv. ' + r.level + ' &nbsp; 획득 ' + coin(r.credits) + '</div>' + bookIcons(r.skills) + actionRow(btn('log', '목록으로')));
}

export function settings(v, active = false) {
  const row = (id, label) => '<label class="toggle"><span>' + label + '</span><input data-setting="' + id + '" type="checkbox" ' + (v.prefs[id] ? 'checked' : '') + '><i></i></label>';
  const range = (id, label) => '<label class="range"><span>' + label + '</span><input data-setting="' + id + '" type="range" min="0" max="100" value="' + v.prefs[id] + '"><output>' + v.prefs[id] + '%</output></label>';
  return panel('prefs', '환경 설정', '',
    '<div class="prefs-list">' + row('sound', '전체 소리') + range('music', '배경 음악') + range('fx', '효과음') + row('numbers', '피해량 표시') + row('shake', '화면 흔들림') + row('reduce', '광원과 연출 줄이기') + '</div>' +
    (v.highest > 0 && !active ? btn('challenge', '오염 단계 · ' + difficultyNames[v.challenge]) : '') +
    '<p class="note">생존 기록과 설정은 이 브라우저에 자동 저장됩니다.</p>');
}

export function challenge(v) {
  return panel('challenge', '오염 단계', '높은 오염 단계에서 탈출하면 다음 단계가 개방됩니다.',
    '<div class="levels">' + difficultyNames.map((name, i) => '<button class="level ' + (v.challenge === i ? 'on' : '') + '" data-act="difficulty" data-id="' + i + '" ' + (v.highest < i ? 'disabled' : '') + '>' +
      icon(v.highest < i ? 'lock' : 'biohazard') + '<div><h3>' + name + '</h3><p>' + phases[i].rule + (i ? '<br>감염체 체력 +' + phases[i].hp + '% · 공격력 +' + phases[i].dmg + '% · 속도 +' + phases[i].speed + '%' : '') + '</p></div><strong>' + (i ? '스크랩 +' + 35 * i + '%' : '기본 보급') + '</strong></button>').join('') + '</div>');
}

export function heroInfo(v) {
  return panel('about', '생존자 선택', '생존자를 선택해 전투 스타일을 전환할 수 있습니다.',
    '<div class="bios">' + Object.entries(heroes).map(([id, h]) => '<button data-act="pickHero" data-id="' + id + '" class="bio ' + id + (id === v.hero ? ' on' : '') + '">' +
      '<div class="portraitArt"></div><div class="bio-body"><h3>' + h.name + ' <span>' + h.title + '</span></h3>' +
      '<p class="base">기본 체력 ' + h.hp + ' · 공격력 ' + h.attack + '</p><h4>' + h.style + '</h4><p>' + h.detail + '</p>' +
      '<h4>' + h.ultimate + '</h4><p>' + h.power + '</p></div></button>').join('') + '</div>');
}

function controls() {
  const row = (a, b, c) => '<div class="instruction"><b>' + a + '</b><span>' + b + '</span><p>' + c + '</p></div>';
  return '<div class="instructions">' +
    row('이동', '<kbd>WASD</kbd> / <kbd>L 스틱</kbd>', '키보드, 게임패드 좌측 스틱·십자키 또는 터치 드래그로 이동합니다.') +
    row('공격 · 조준', '자동 공격 / <kbd>R 스틱</kbd>', '가까운 감염체를 자동 공격합니다. 마우스 좌클릭이나 우측 스틱으로 직접 조준합니다.') +
    row('전술 회피', '<kbd>Space</kbd> / <kbd>A</kbd> <kbd>RT</kbd>', '이동 방향으로 돌진하며 적을 베어냅니다. 잠시 무적이 됩니다.') +
    row('필살기', '<kbd>E</kbd> / <kbd>Y</kbd> <kbd>LT</kbd>', '감염체를 처치하면 게이지가 찹니다. 100%에서 발동하세요.') +
    row('장비 선택', '<kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> / <kbd>A</kbd>', '카드 클릭, 숫자 키, 게임패드 방향키+<kbd>A</kbd>로 선택(<kbd>X</kbd>/<kbd>R</kbd> 재요청)합니다.') +
    row('일시정지', '<kbd>Esc</kbd> / <kbd>Start</kbd>', '현재 전투 능력치를 확인하거나 작전에서 철수합니다.') +
    '</div><p class="note">Xbox · DualSense · Switch Pro 등 표준 게임패드와 햅틱 진동을 지원합니다.</p>';
}

function rules() {
  return '<div class="rules">' + [
    [2, '최종 봉쇄 코어까지 생존하라', '열여섯 개의 오염 구역을 돌파하고 각 구역의 우두머리 변이체를 처치하세요. 붉은 경고 구역이 차오르면 회피로 빠져나가세요.'],
    [8, '바이오 코어와 구급팩', '빛나는 코어를 회수하면 레벨이 오릅니다. 군견 볼트도 곁에서 코어를 주워 옵니다. 정예를 쓰러뜨리면 구급팩이 떨어집니다.'],
    [13, '구역을 돌파할 때', '우두머리를 격파하면 흩어진 경험치가 모두 회수되고 다음 구역으로 이동할 때 최대 체력의 30%가 회복됩니다. 기밀 보급품 하나를 고르세요.'],
    [12, '작전이 끝나면', '레벨과 전술 장비는 초기화됩니다. 획득한 스크랩으로 공방에서 영구 개조를 진행하세요. 도중에 철수해도 스크랩은 남습니다.']
  ].map(([i, a, b]) => '<div>' + sigil(i) + '<div><h3>' + a + '</h3><p>' + b + '</p></div></div>').join('') + '</div>';
}

function combos() {
  return '<p class="explain">두 전술 장비를 모두 장착하고 합계가 3단계 이상이면 다음 레벨에 오버클럭 카드가 등장합니다.</p><div class="rules">' + evolutions.map(e =>
    '<div>' + sigil(e.icon) + '<div><h3>' + e.name + '</h3><strong>' + e.needs.map(id => index[id].name).join(' + ') + '</strong><p>' + e.describe() + '</p></div></div>'
  ).join('') + '</div>';
}

export function guide(page = 0) {
  return panel('guide', '생존 매뉴얼', '', tabs('guide', ['조작 방법', '생존 규칙', '오버클럭 조합'], page) + [controls, rules, combos][page]());
}

export function pause(r) {
  return panel('pause', '작전 일시정지', areas[r.area].title + ' · ' + difficultyNames[r.difficulty] + ' · ' + prettyTime(r.elapsed),
    stats([['공격력', Math.round(r.strength)], ['초당 공격', (1 / r.cadence).toFixed(1)], ['치명타', Math.round(100 * r.crit) + '%'], ['사거리', Math.round(r.reach)]]) +
    (r.owned.length ? bookIcons(r.skills) : '<div class="note">바이오 코어를 회수해 첫 전술 장비를 장착하세요.</div>') +
    '<div class="note">이번 작전에서 확보한 스크랩 ' + coin(r.credits) + '</div>' +
    actionRow(btn('resume', '전투 계속', true), btn('guide', '생존 매뉴얼'), btn('settings', '환경 설정'), btn('giveUp', '긴급 철수')));
}

export function confirmReturn(r) {
  return panel('confirm', '긴급 철수할까요?', '이번 작전에서 얻은 레벨과 장비는 초기화되지만, 확보한 ' + r.credits + ' 스크랩은 남습니다.',
    actionRow(btn('resume', '전투 계속', true), btn('return', '철수하기')));
}

function resonance(r, c) {
  if (c.needs) return c.needs.map(id => index[id].name).join(' + ');
  const pair = evolutions.find(e => e.needs.includes(c.id));
  if (!pair || r.skills[pair.id]) return '';
  const other = pair.needs.find(id => id !== c.id);
  return (r.skills[other] ? '◆ ' : '') + index[other].name + ' 연계 · ' + pair.name;
}

export function choices(r) {
  const reward = r.mode === 'prize';
  const cards = '<div class="cards">' + r.choices.map((c, i) => {
    const l = r.skills[c.id] || 0, combo = resonance(r, c), tier = (c.needs ? 'awaken' : reward ? 'treasure' : '');
    return '<button class="choice ' + tier + '" data-act="select" data-id="' + i + '">' +
      '<div class="medallion">' + sigil(c.icon) + '</div><div class="choiceContent">' +
      '<div class="rarity">' + c.type + (c.max > 1 && c !== index.tea ? '  ·  ' + (l ? 'Lv. ' + (l + 1) : '신규') : '') + '</div>' +
      '<h3>' + c.name + '</h3><p>' + c.describe(l + 1) + '</p>' +
      (combo ? '<small>' + combo + '</small>' : '') + '</div><kbd>' + (i + 1) + '</kbd></button>';
  }).join('') + '</div>';
  const foot = reward ? '<p class="note">다음 구역　' + areas[r.area + 1].title + '</p>' :
    '<footer><button class="reroll" data-act="reroll" ' + (!r.rerolls ? 'disabled' : '') + '>' + icon('refresh') + ' 보급 재요청 <b>' + r.rerolls + ' / 2</b></button></footer>';
  return panel('selection', reward ? '기밀 보급품 선택' : '전술 장비 선택', reward ? areas[r.area].boss + ' 격파 · 최대 체력의 30% 회복' : '이번 작전에 투입할 장비를 하나 선택하세요.', cards + foot, false, reward ? '구역 돌파' : 'LEVEL ' + r.level);
}

export function result(r, v, unlock) {
  const win = r.outcome === 'win', back = r.outcome === 'back';
  return panel('result ' + r.outcome, win ? '헬기 탈출 성공' : back ? '긴급 철수 완료' : '생존 실패',
    win ? '데드라인 엠퍼러를 격파하고 최종 봉쇄 코어를 정화했습니다.' : back ? '군견 볼트와 함께 안전 지대로 복귀했습니다.' : areas[r.area].title + '에서 감염체 무리에 포위되었습니다. 공방에서 장비를 개조하세요.',
    '<div class="spoils"><span>확보 스크랩</span>' + coin(r.credits) + '</div>' +
    stats([['생존 시간', prettyTime(r.time)], ['처치', comma(r.kills)], ['연속 처치', comma(r.best)], ['우두머리', r.bosses + ' / ' + areas.length]]) +
    (unlock ? '<button class="newMode" data-act="challenge">새 오염 단계 개방 · ' + difficultyNames[v.highest] + '</button>' : '') +
    '<p class="note">보유 스크랩 ' + coin(v.balance) + '　·　레벨과 전술 장비는 다음 작전에서 초기화됩니다.</p>' +
    actionRow(btn('start', '다시 출격', true), btn('forge', '보급품 공방'), btn('home', '시작 화면')), false, heroes[r.hero].title + ' ' + heroes[r.hero].name + '　·　Lv. ' + r.level);
}
