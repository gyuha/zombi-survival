// 사선 · DEADLINE — 좀비 서바이벌 액션 로그라이트 데이터 정의
export const heroes = {
  ranger: {
    name: '강현',
    title: '특수 유격대',
    color: '#4ef5c8',
    edge: '#00b894',
    ink: '#07352e',
    hp: 35,
    pace: 239,
    attack: 16,
    cadence: 0.425,
    reach: 124,
    ultimate: '전술 폭격',
    style: '관통 산탄 · 마체테',
    detail: '근접 참격과 동시에 감염체를 꿰뚫는 철갑 산탄을 발사합니다. 세 번째 공격은 세 줄기 부채꼴 산탄을 퍼뜨립니다.',
    power: '전술 충격파로 주변 감염체를 밀어내고, 사방으로 관통 소이탄을 쏟아냅니다.',
  },
  breaker: {
    name: '서연',
    title: '특수 소방대',
    color: '#ff7b54',
    edge: '#e82828',
    ink: '#4d0b0b',
    hp: 42,
    pace: 225,
    attack: 23,
    cadence: 0.46,
    reach: 161,
    ultimate: '화염 폭풍',
    style: '광역 회전 도끼',
    detail: '가열된 소방 도끼로 넓은 반원을 베어냅니다. 세 번째 공격은 360도 회전하며 등 뒤의 감염체까지 분쇄합니다.',
    power: '거대한 화염 고리를 그려 주변을 휩쓸고, 궤적에 닿은 감염체를 불태웁니다.',
  }
};

export const phases = [
  { name: '1단계 · 경계', hp: 0, dmg: 0, speed: 0, rule: '기본 오염 구역' },
  { name: '2단계 · 확산', hp: 35, dmg: 15, speed: 6, rule: '독성 포자 지대가 생존자를 추적합니다.' },
  { name: '3단계 · 봉쇄', hp: 80, dmg: 30, speed: 12, rule: '포자 지대가 늘고 변이 정예가 둘씩 출현합니다.' },
  { name: '4단계 · 멸절', hp: 140, dmg: 45, speed: 18, rule: '포자 지대가 세 개로 늘고 우두머리가 일찍 폭주합니다.' }
];

// 스테이지별 고유 지형/경계 레이아웃 (네모 고정 탈피: 원형·팔각형·끊어진 대교·무한 지하 통로·기둥 창고)
export const layouts = [
  // 0: 봉쇄된 4번 국도 — 길쭉한 고속도로 (좌우 바리케이드 봉쇄)
  { shape: 'bridge', w: 2560, h: 1000, cx: 1280, cy: 500, rx: 1120, ry: 295, brokenEnds: false },
  // 1: 동결된 지하철 3호선 — 무한 반복 지하철 선로/승강장 통로
  { shape: 'infinite', w: 1280, h: 1000, cx: 640, cy: 500, rx: 1e9, ry: 280, loopX: true, tileW: 1280 },
  // 2: 중앙병원 옥상 헬기장 — 원형 옥상 헬기패드
  { shape: 'circle', w: 1520, h: 1520, cx: 760, cy: 760, r: 545 },
  // 3: 오염된 하수 처리장 — 무한 반복 지하 배수 터널
  { shape: 'infinite', w: 1280, h: 1000, cx: 640, cy: 500, rx: 1e9, ry: 275, loopX: true, tileW: 1280 },
  // 4: 정전된 발전소 터빈실 — 원형 터빈 발전 링
  { shape: 'circle', w: 1560, h: 1560, cx: 780, cy: 780, r: 565 },
  // 5: 불타는 컨테이너 부두 — 항구 부두 + 불타는 컨테이너 장애물
  { shape: 'pier', w: 2040, h: 1100, cx: 1020, cy: 550, rx: 860, ry: 410, pillars: [{ x: 640, y: 360, w: 148, h: 74 }, { x: 1400, y: 740, w: 148, h: 74 }] },
  // 6: 봉인된 생체 연구소 B5 — 팔각형 격리 실험실
  { shape: 'octagon', w: 1640, h: 1320, cx: 820, cy: 660, rx: 640, ry: 495, cut: 885 },
  // 7: 그라운드 제로 · 최후의 방공호 — 거대 원형 방폭 격벽
  { shape: 'circle', w: 1600, h: 1600, cx: 800, cy: 800, r: 585 },
  // 8: 침수된 지하 주차장 B4 — 침수 주차장 + 콘크리트 기둥 4개
  { shape: 'pier', w: 1960, h: 1160, cx: 980, cy: 580, rx: 820, ry: 440, pillars: [{ x: 660, y: 390, w: 68, h: 68 }, { x: 1300, y: 390, w: 68, h: 68 }, { x: 660, y: 770, w: 68, h: 68 }, { x: 1300, y: 770, w: 68, h: 68 }] },
  // 9: 붕괴된 중앙 대교 — 길쭉한 평형 대교, 양 끝은 끊어진 절벽 다리
  { shape: 'bridge', w: 2720, h: 960, cx: 1360, cy: 480, rx: 1180, ry: 255, brokenEnds: true },
  // 10: 냉동 물류 창고 — 냉동 창고 + 선반 섬 장애물
  { shape: 'pier', w: 1980, h: 1140, cx: 990, cy: 570, rx: 830, ry: 430, pillars: [{ x: 690, y: 570, w: 130, h: 78 }, { x: 1290, y: 570, w: 130, h: 78 }] },
  // 11: 폐쇄된 화학 정유소 — 팔각형 정유 플랫폼
  { shape: 'octagon', w: 1660, h: 1340, cx: 830, cy: 670, rx: 650, ry: 500, cut: 900 },
  // 12: 과부하 변전소 코어 — 팔각형 고압 변전 허브
  { shape: 'octagon', w: 1660, h: 1340, cx: 830, cy: 670, rx: 650, ry: 500, cut: 900 },
  // 13: 화염 소각장 지하로 — 무한 반복 지하 화염 통로
  { shape: 'infinite', w: 1280, h: 980, cx: 640, cy: 490, rx: 1e9, ry: 265, loopX: true, tileW: 1280 },
  // 14: 극비 유전자 배양동 — 팔각형 생체 배양실
  { shape: 'octagon', w: 1680, h: 1360, cx: 840, cy: 680, rx: 660, ry: 510, cut: 915 },
  // 15: 데드라인 · 최종 봉쇄 코어 — 초대형 원형 최종 심연 코어
  { shape: 'circle', w: 1680, h: 1680, cx: 840, cy: 840, r: 615 }
];

export const areas = [
  {
    title: '봉쇄된 4번 국도',
    guardian: '방폭 진압대 좀비',
    boss: '불도저 타이런트',
    intro: '아스팔트를 부수는 돌진과 철근 강타를 피하세요.',
    time: 55,
    hp: 1620,
    color: '#ff7847',
    scene: '불타는 바리케이드 너머로 감염체 무리가 몰려옵니다.'
  },
  {
    title: '동결된 지하철 3호선',
    guardian: '냉동 추적자',
    boss: '서리 숙주 퀸',
    intro: '얼어붙은 선로 위로 쏟아지는 냉기 돌진을 피하세요.',
    time: 60,
    hp: 3890,
    color: '#58d8ff',
    scene: '정전된 환승 통로 끝에서 차가운 포효가 울립니다.'
  },
  {
    title: '중앙병원 옥상 헬기장',
    guardian: '변이 까마귀 떼',
    boss: '에이펙스 네메시스',
    intro: '붉은 촉수가 펼쳐지면 광역 절단에 대비하세요.',
    time: 65,
    hp: 6400,
    color: '#ff3855',
    scene: '구조 신호탄이 오르자 최상위 포식자가 모습을 드러냅니다.'
  },
  {
    title: '오염된 하수 처리장',
    guardian: '독성 침식자',
    boss: '역병 리바이어던',
    intro: '부식성 산성 포자와 광역 독성 폭발을 피하세요.',
    time: 65,
    hp: 9400,
    color: '#a8ff2e',
    scene: '화학 탱크가 터진 지하 수로에서 거대한 그림자가 기어 나옵니다.'
  },
  {
    title: '정전된 발전소 터빈실',
    guardian: '고압 변이체',
    boss: '볼트 저거너트',
    intro: '고속 전격 돌진과 십자 방전 지대를 주의하세요.',
    time: 70,
    hp: 13200,
    color: '#b970ff',
    scene: '비상 발전기가 과부하되며 보랏빛 전류가 바닥을 훑습니다.'
  },
  {
    title: '불타는 컨테이너 부두',
    guardian: '소이 방화광',
    boss: '인페르노 골리앗',
    intro: '용광로 화염 강타와 연쇄 소이탄 세례를 피하세요.',
    time: 70,
    hp: 17800,
    color: '#ff6424',
    scene: '불길에 휩싸인 항구 야적장 한가운데서 쇳사슬이 끌립니다.'
  },
  {
    title: '봉인된 생체 연구소 B5',
    guardian: '키메라 실험체',
    boss: '키메라 프로토타입',
    intro: '연속 도약 돌진과 뼈 낫 광역 베기에 대비하세요.',
    time: 75,
    hp: 23400,
    color: '#ff45b5',
    scene: '격리 캡슐이 깨지며 금지된 실험체가 어둠 속에서 깨어납니다.'
  },
  {
    title: '그라운드 제로 · 최후의 방공호',
    guardian: '오메가 근위체',
    boss: '오메가 숙주 · 제로',
    intro: '최종 군주의 전방위 탄막과 혈광 참격을 뚫고 생존하세요.',
    time: 80,
    hp: 31000,
    color: '#ff2e4c',
    scene: '모든 감염의 근원지, 최후의 격벽 너머로 군주가 강림합니다.'
  },
  {
    title: '침수된 지하 주차장 B4',
    guardian: '수몰 포식자',
    boss: '어비스 크롤러',
    intro: '어둠 속 수면 위로 솟구치는 연쇄 돌진을 피하세요.',
    time: 75,
    hp: 41000,
    color: '#36d9b8',
    scene: '침수된 지하 주차장 기둥 사이로 기괴한 물보라가 칩니다.'
  },
  {
    title: '붕괴된 중앙 대교',
    guardian: '강철 돌격병',
    boss: '브리지 데몰리셔',
    intro: '교각을 무너뜨리는 연속 강타와 충격파를 피하세요.',
    time: 75,
    hp: 54000,
    color: '#ff9c3b',
    scene: '끊어진 대교 위, 강풍과 함께 철근 괴수가 모습을 드러냅니다.'
  },
  {
    title: '냉동 물류 창고',
    guardian: '빙결 파수꾼',
    boss: '크라이오 콜로서스',
    intro: '영하의 냉기 폭풍과 고속 빙결 돌진을 피하세요.',
    time: 80,
    hp: 70000,
    color: '#66e5ff',
    scene: '얼어붙은 냉동 컨테이너 사이로 살얼음이 번집니다.'
  },
  {
    title: '폐쇄된 화학 정유소',
    guardian: '맹독 분쇄자',
    boss: '베놈 하이드라',
    intro: '사방으로 퍼지는 맹독 장판과 산성 탄막을 피하세요.',
    time: 80,
    hp: 90000,
    color: '#b8ff2e',
    scene: '유독 가스가 자욱한 정유 탑 아래에서 맹독 군체가 꿈틀거립니다.'
  },
  {
    title: '과부하 변전소 코어',
    guardian: '아크 스토커',
    boss: '스톰 오버로드',
    intro: '고압 전격 돌진과 연속 십자 방전을 회피하세요.',
    time: 85,
    hp: 115000,
    color: '#c278ff',
    scene: '고압 변압기가 폭주하며 보랏빛 뇌전이 전장을 가릅니다.'
  },
  {
    title: '화염 소각장 지하로',
    guardian: '재앙 방화수',
    boss: '마그마 베히모스',
    intro: '용암 파편이 쏟아지는 화염 강타에 대비하세요.',
    time: 85,
    hp: 145000,
    color: '#ff5722',
    scene: '꺼지지 않는 소각로 불길 속에서 거대한 화염 야수가 깨어납니다.'
  },
  {
    title: '극비 유전자 배양동',
    guardian: '변이 학살자',
    boss: '네크로 키메라 X',
    intro: '초고속 연속 도약과 쌍낫 광역 절단을 피하세요.',
    time: 90,
    hp: 185000,
    color: '#ff38a8',
    scene: '마지막 배양 탱크가 폭발하며 궁극 실험체가 해방됩니다.'
  },
  {
    title: '데드라인 · 최종 봉쇄 코어',
    guardian: '종말의 사도',
    boss: '데드라인 엠퍼러',
    intro: '모든 변이를 집약한 최종 지배자의 총공세를 버텨내세요.',
    time: 95,
    hp: 240000,
    color: '#ff1e3c',
    scene: '인류 최후의 사선, 심연의 봉쇄 코어에서 최종 지배자가 깨어납니다.'
  }
];

export const meta = [
  { id: 'power', name: '무기 개조', icon: 0, desc: '공격력', unit: '%', step: 6, max: 8, fee: 85 },
  { id: 'spirit', name: '방탄 조끼', icon: 3, desc: '최대 체력', unit: '', step: 6, max: 8, fee: 65 },
  { id: 'haste', name: '속사 훈련', icon: 1, desc: '공격 속도', unit: '%', step: 5, max: 6, fee: 120 },
  { id: 'paws', name: '볼트 탐지기', icon: 8, desc: '경험치 회수 범위', unit: '%', step: 16, max: 5, fee: 55 },
  { id: 'dash', name: '전술 구르기', icon: 7, desc: '회피 대기 시간', unit: '%', step: -6, max: 5, fee: 95 },
  { id: 'charge', name: '아드레날린 펌프', icon: 2, desc: '필살기 충전 속도', unit: '%', step: 10, max: 5, fee: 110 }
];

export function price(id, level) {
  return Math.round(meta.find(s => s.id === id).fee * (1 + level * 1.15 + level * level * 0.45) / 5) * 5;
}

export const artSkills = [
  { id: 'sword', name: '할로우 포인트', icon: 0, type: '무장', max: 5, describe: l => '모든 공격의 위력이 ' + (20 * l) + '% 증가합니다.' },
  { id: 'speed', name: '전투 자극제', icon: 1, type: '무장', max: 4, describe: l => '공격 속도가 ' + (18 * l) + '%, 이동 속도가 ' + (4 * l) + '% 증가합니다.' },
  { id: 'arc', name: '광역 타격', icon: 2, type: '무장', max: 4, describe: l => '무기 사거리가 ' + (18 * l) + '%, 타격 각도가 ' + (12 * l) + '° 증가합니다.' },
  { id: 'health', name: '긴급 수혈팩', icon: 3, type: '생존', max: 3, describe: l => '최대 체력 +' + (12 * l) + '. 선택 즉시 체력을 20 회복합니다.' },
  { id: 'ice', name: '액체질소 수류탄', icon: 4, type: '전술', max: 4, describe: l => '주변 감염체를 ' + (1 + l * 0.5) + '초간 동결하고 ' + (55 + 30 * l) + '% 피해를 줍니다. ' + (6 - l * 0.6).toFixed(1) + '초마다 발동합니다.' },
  { id: 'light', name: '테슬라 코일', icon: 5, type: '전술', max: 4, describe: l => '2초마다 고압 전류가 감염체 ' + (l * 2 + 1) + '마리를 타고 흐르며 각각 ' + (90 + l * 25) + '% 피해를 줍니다.' },
  { id: 'fire', name: '소이 드론', icon: 6, type: '전술', max: 4, describe: l => '화염 드론 ' + (1 + l) + '대가 주위를 선회하며 닿은 적에게 ' + (46 + l * 12) + '% 피해를 줍니다.' },
  { id: 'knives', name: '자동 석궁 볼트', icon: 7, type: '전술', max: 4, describe: l => '2.4초마다 관통 볼트 ' + (l + 2) + '발을 발사합니다. 볼트는 감염체를 꿰뚫습니다.' },
  { id: 'cat', name: '군견 볼트 돌격', icon: 8, type: '동행', max: 4, describe: l => '볼트가 ' + (2 - l * 0.28).toFixed(1) + '초마다 감염체에게 뛰어들어 주변에 ' + (140 + 60 * l) + '% 피해를 줍니다.' },
  { id: 'crit', name: '약점 조준기', icon: 9, type: '무장', max: 4, describe: l => '치명타 확률이 ' + (12 * l) + '%p 증가합니다. 치명타는 2배 피해를 줍니다.' },
  { id: 'ward', name: '에너지 방어막', icon: 10, type: '생존', max: 3, describe: l => '피해를 한 번 무효화하는 방어막이 ' + (24 - l * 4) + '초마다 재생됩니다.' },
  { id: 'drain', name: '혈청 추출기', icon: 11, type: '생존', max: 3, describe: l => '감염체를 18마리 처치할 때마다 체력을 ' + (l + 1) + ' 회복합니다.' }
];

export const evolutions = [
  { id: 'phoenix', name: '네이팜 하운드', icon: 14, needs: ['fire', 'cat'], type: '오버클럭', max: 1, describe: () => '볼트가 착지할 때 화염 파편 여덟 줄기가 사방으로 폭발합니다.' },
  { id: 'storm', name: '레일건 볼트', icon: 15, needs: ['light', 'knives'], type: '오버클럭', max: 1, describe: () => '테슬라 전격이 두 번 방전되고, 관통 볼트의 피해가 두 배가 됩니다.' },
  { id: 'lotus', name: '절대영도 프로토콜', icon: 13, needs: ['ice', 'arc'], type: '오버클럭', max: 1, describe: () => '액체질소가 전장 전체를 덮고 동결된 감염체가 받는 피해가 두 배가 됩니다.' }
];

export const treasures = [
  { id: 'tiger', name: '대물 저격탄', icon: 9, type: '기밀 보급', describe: () => '우두머리 감염체에게 주는 피해가 45% 증가합니다.' },
  { id: 'necklace', name: '전투 아드레날린', icon: 13, type: '기밀 보급', describe: () => '회피 돌진으로 적을 타격하면 체력을 5 회복하고 2초간 공격 속도가 40% 증가합니다.' },
  { id: 'sun', name: '황금 인식표', icon: 12, type: '기밀 보급', describe: () => '지금부터 얻는 스크랩이 50% 증가하고 공격력이 12% 증가합니다.' },
  { id: 'feather', name: '자동 제세동기', icon: 14, type: '기밀 보급', describe: () => '쓰러질 때 한 번 소생하고 최대 체력의 60%를 회복합니다.' },
  { id: 'dragon', name: '오버드라이브 코어', icon: 15, type: '기밀 보급', describe: () => '필살기 피해가 65% 증가하고 사용 직후 게이지가 30% 충전됩니다.' },
  { id: 'kevlar', name: '티타늄 방탄판', icon: 10, type: '기밀 보급', describe: () => '최대 체력이 18 증가하고 즉시 체력을 18 회복합니다.' },
  { id: 'scope', name: '열화상 조준경', icon: 0, type: '기밀 보급', describe: () => '치명타 확률이 18%p 증가하고 공격력이 15% 증가합니다.' },
  { id: 'booster', name: '전술 부스터', icon: 1, type: '기밀 보급', describe: () => '이동 속도가 14% 증가하고 공격 속도가 18% 증가합니다.' },
  { id: 'siphon', name: '나노 혈청 팩', icon: 11, type: '기밀 보급', describe: () => '감염체를 12마리 처치할 때마다 체력을 3 회복합니다.' },
  { id: 'magnetCore', name: '고출력 자석 코어', icon: 2, type: '기밀 보급', describe: () => '경험치 회수 범위가 60% 증가하고 무기 사거리가 15% 증가합니다.' },
  { id: 'apRounds', name: '철갑 탄창', icon: 0, type: '기밀 보급', describe: () => '모든 공격의 위력이 22% 증가합니다.' },
  { id: 'reflexChip', name: '반사신경 칩', icon: 7, type: '기밀 보급', describe: () => '전술 회피 대기 시간이 20% 감소하고 이동 속도가 10% 증가합니다.' },
  { id: 'cryoCore', name: '극저온 냉각기', icon: 4, type: '기밀 보급', describe: () => '공격 속도가 22% 증가하고 치명타 확률이 10%p 증가합니다.' },
  { id: 'bioFilter', name: '생체 정화 필터', icon: 3, type: '기밀 보급', describe: () => '최대 체력이 15 증가하고 우두머리 피해가 25% 증가합니다.' },
  { id: 'overloadCell', name: '과충전 배터리', icon: 5, type: '기밀 보급', describe: () => '필살기 충전 속도가 35% 증가하고 사거리가 12% 증가합니다.' },
  { id: 'k9Armor', name: '군견 전술 갑주', icon: 8, type: '기밀 보급', describe: () => '공격력이 16% 증가하고 획득 스크랩이 25% 증가합니다.' }
];

export const fallback = {
  id: 'tea',
  icon: 11,
  name: '응급 구급상자',
  type: '회복',
  max: 99,
  describe: () => '체력을 50 회복하고 필살기 게이지를 50% 채웁니다.'
};

export const index = Object.fromEntries([...artSkills, ...evolutions, ...treasures, fallback].map(v => [v.id, v]));

export const enemies = [
  { name: '워커', hp: 22, pace: 78, r: 14, size: 59, dmg: 9, xp: 1 },
  { name: '러너', hp: 32, pace: 105, r: 16, size: 68, dmg: 11, xp: 1.3 },
  { name: '스피터', hp: 39, pace: 72, r: 16, size: 67, dmg: 10, xp: 2 },
  { name: '블로터', hp: 25, pace: 80, r: 14, size: 56, dmg: 12, xp: 1.6 },
  { name: '브루트', hp: 103, pace: 55, r: 23, size: 91, dmg: 16, xp: 3 }
];

export const prettyTime = t => String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(Math.max(0, Math.floor(t)) % 60).padStart(2, '0');
export const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));
export const comma = n => Math.floor(n).toLocaleString('ko-KR');
