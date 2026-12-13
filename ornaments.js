// 전술 UI 아이콘 및 16종 서바이벌 장비/스킬 벡터 엠블럼
const p = d => '<path d="' + d + '"/>';

const icons = {
  swords: p('M14.5 17.5 3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2M14.5 6.5 18 3h3v3l-3.5 3.5M5 14l4 4M7 17l-3 3M3 19l2 2'),
  forge: p('M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z'),
  scroll: p('M4 4h16v16H4zM8 8h8M8 12h8M8 16h5'),
  gamepad: p('M6 11h4M8 9v4M15 12h.01M18 10h.01M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z'),
  coin: '<polygon points="12,2 21,7 21,17 12,22 3,17 3,7" fill="#3a2f15" stroke="#f0c050" stroke-width="1.5"/><circle cx="12" cy="12" r="5" fill="#d9a432" stroke="#ffe599" stroke-width="1.2"/><circle cx="12" cy="12" r="2" fill="#231c0d"/>',
  settings: '<circle cx="12" cy="12" r="3.2"/>' + p('M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z'),
  sound: p('M3 9h4l5-4v14l-5-4H3zM16 8.5a5 5 0 0 1 0 7M19 5.5a9 9 0 0 1 0 13'),
  mute: p('M3 9h4l5-4v14l-5-4H3zM16 9l6 6M22 9l-6 6'),
  expand: p('M3 9V3h6M15 3h6v6m0 6v6h-6M9 21H3v-6'),
  shrink: p('M3 9h6V3m6 0v6h6m0 6h-6v6m-6 0v-6H3'),
  info: '<circle cx="12" cy="12" r="9.5"/>' + p('M12 16v-5m0-3v-.3'),
  pause: '<path d="M8.5 5v14m7-14v14" stroke-width="3.4"/>',
  skull: p('M7.3 16.3a8 8 0 1 1 9.4 0V21H7.3ZM10.5 21v-3m3 3v-3') + '<g fill="currentColor"><circle cx="8.8" cy="11.8" r="1.6"/><circle cx="15.2" cy="11.8" r="1.6"/></g>',
  dash: '<path d="M2 15l10-3 4-9-1 7 7-1-12 12 2-6z" fill="currentColor" stroke="none"/>',
  ult: '<circle cx="12" cy="12" r="8.5" stroke-dasharray="4 2"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4"/><circle cx="12" cy="12" r="3" fill="currentColor"/>',
  biohazard: '<circle cx="12" cy="12" r="2.2"/><path d="M12 2.5a5.5 5.5 0 0 0-4.7 8.4M12 2.5a5.5 5.5 0 0 1 4.7 8.4M3.8 16.8a5.5 5.5 0 0 0 9.6-1M20.2 16.8a5.5 5.5 0 0 1-9.6-1M7.3 10.9a5.5 5.5 0 0 0 0 5.9M16.7 10.9a5.5 5.5 0 0 1 0 5.9"/>',
  close: p('M5 5l14 14M19 5 5 19'),
  refresh: p('M20 10a8 8 0 1 0-1.2 6M20 4v6h-6'),
  play: '<path d="M6 3v18l14-9Z" fill="currentColor"/>',
  tick: p('m3 12 6 6L21 5'),
  lock: p('M7 10V7a5 5 0 0 1 10 0v3m-5 4v3') + '<rect x="4" y="10" width="16" height="12" rx="2"/>',
};

export const icon = name =>
  '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
  (icons[name] || '') + '</svg>';

export function setIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach(n => n.innerHTML = icon(n.dataset.icon));
}

// 16종 장비·스킬·보급품 엠블럼 SVG (viewBox 0 0 48 48)
const emblemDefs = [
  // 0: 할로우 포인트 / 무기 개조 (탄두 + 십자)
  `<circle cx="24" cy="24" r="21" fill="#1e1713" stroke="#ff9d47" stroke-width="2"/>
   <path d="M24 8c5 5 7 11 7 18v10H17V26c0-7 2-13 7-18z" fill="#ff9d47"/>
   <path d="M24 12c2.5 3.5 3.5 7.5 3.5 13v8h-7v-8c0-5.5 1-9.5 3.5-13z" fill="#fff0c2"/>
   <rect x="16" y="34" width="16" height="4" rx="1" fill="#c94b24"/>`,
  // 1: 전투 자극제 / 속사 훈련 (아드레날린 주사기)
  `<circle cx="24" cy="24" r="21" fill="#10211c" stroke="#4ef5c8" stroke-width="2"/>
   <path d="M31 11l6 6-14 14-6-6 14-14z" fill="#175949" stroke="#4ef5c8" stroke-width="2"/>
   <path d="M19 23l6 6M23 19l6 6M15 33l-4 4M34 14l3-3M30 8l10 10" stroke="#a6ffea" stroke-width="2.2" stroke-linecap="round"/>`,
  // 2: 광역 타격 / 아드레날린 펌프 (충격파 아크)
  `<circle cx="24" cy="24" r="21" fill="#211812" stroke="#f0c050" stroke-width="2"/>
   <path d="M10 34A18 18 0 0 1 36 12" fill="none" stroke="#ff8f3a" stroke-width="5" stroke-linecap="round"/>
   <path d="M15 36A14 14 0 0 1 36 18" fill="none" stroke="#fff0b8" stroke-width="2.5" stroke-linecap="round"/>
   <circle cx="34" cy="14" r="3" fill="#fff"/>`,
  // 3: 긴급 수혈팩 / 방탄 조끼 (메디컬 크로스)
  `<circle cx="24" cy="24" r="21" fill="#241115" stroke="#ff5263" stroke-width="2"/>
   <rect x="20" y="11" width="8" height="26" rx="2" fill="#ff4d5e"/>
   <rect x="11" y="20" width="26" height="8" rx="2" fill="#ff4d5e"/>
   <rect x="22" y="14" width="4" height="20" rx="1" fill="#ffd9dd"/>
   <rect x="14" y="22" width="20" height="4" rx="1" fill="#ffd9dd"/>`,
  // 4: 액체질소 수류탄 (빙결 크리스탈)
  `<circle cx="24" cy="24" r="21" fill="#0d1e2b" stroke="#58d8ff" stroke-width="2"/>
   <path d="M24 8v32M10 16l28 16M38 16L10 32" stroke="#7ce6ff" stroke-width="2.6" stroke-linecap="round"/>
   <polygon points="24,15 31,24 24,33 17,24" fill="#d9f9ff" stroke="#30b8ff" stroke-width="1.5"/>`,
  // 5: 테슬라 코일 (고압 번개)
  `<circle cx="24" cy="24" r="21" fill="#1c1229" stroke="#b980ff" stroke-width="2"/>
   <polygon points="27,7 13,26 23,26 19,41 35,21 25,21" fill="#d7b8ff" stroke="#994dff" stroke-width="1.5"/>`,
  // 6: 소이 드론 (화염/네이팜)
  `<circle cx="24" cy="24" r="21" fill="#26130c" stroke="#ff6e30" stroke-width="2"/>
   <path d="M24 9c6 7 11 12 11 19a11 11 0 0 1-22 0c0-5 3-9 5-12 0 4 2 6 3 6 0-5 1-9 3-13z" fill="#ff6624"/>
   <path d="M24 20c3 4 5 7 5 10a5 5 0 0 1-10 0c0-3 2-6 5-10z" fill="#ffe680"/>`,
  // 7: 자동 석궁 볼트 / 전술 구르기 (관통 볼트 3발)
  `<circle cx="24" cy="24" r="21" fill="#10211a" stroke="#6df7b8" stroke-width="2"/>
   <path d="M12 35L35 12M35 12l-9 1M35 12l-1 9" stroke="#9effd3" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
   <path d="M10 24L25 9M23 38L38 23" stroke="#3fd192" stroke-width="2" stroke-linecap="round"/>`,
  // 8: 군견 볼트 돌격 / 볼트 탐지기 (K-9 송곳니/발바닥)
  `<circle cx="24" cy="24" r="21" fill="#241c10" stroke="#f2c45a" stroke-width="2"/>
   <circle cx="15" cy="18" r="3.4" fill="#ffd97d"/>
   <circle cx="21" cy="13.5" r="3.4" fill="#ffd97d"/>
   <circle cx="27" cy="13.5" r="3.4" fill="#ffd97d"/>
   <circle cx="33" cy="18" r="3.4" fill="#ffd97d"/>
   <path d="M16 29c0-5 4-8 8-8s8 3 8 8c0 4-3 6-8 6s-8-2-8-6z" fill="#f0a830"/>`,
  // 9: 약점 조준기 / 대물 저격탄 (레드닷 조준경)
  `<circle cx="24" cy="24" r="21" fill="#241010" stroke="#ff5c5c" stroke-width="2"/>
   <circle cx="24" cy="24" r="11" fill="none" stroke="#ff8275" stroke-width="2"/>
   <path d="M24 8v7M24 33v7M8 24h7M33 24h7" stroke="#ffd2c9" stroke-width="2" stroke-linecap="round"/>
   <circle cx="24" cy="24" r="3.2" fill="#ff3b30"/>`,
  // 10: 에너지 방어막 (육각 쉴드)
  `<circle cx="24" cy="24" r="21" fill="#0f1d2b" stroke="#5cc4ff" stroke-width="2"/>
   <path d="M24 9l12 5v10c0 8-5 13-12 16-7-3-12-8-12-16V14l12-5z" fill="#1b4d78" stroke="#8ce0ff" stroke-width="2"/>
   <path d="M24 14l7 3v6c0 5-3 8-7 10-4-2-7-5-7-10v-6l7-3z" fill="#5cc4ff" opacity="0.5"/>`,
  // 11: 혈청 추출기 / 응급 구급상자 (바이오 혈청)
  `<circle cx="24" cy="24" r="21" fill="#102418" stroke="#5ef28f" stroke-width="2"/>
   <path d="M24 9c0 0 11 12 11 19a11 11 0 0 1-22 0c0-7 11-19 11-19z" fill="#2fd16b" stroke="#a6ffc4" stroke-width="1.6"/>
   <path d="M24 22v10M19 27h10" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/>`,
  // 12: 황금 인식표 (도그태그)
  `<circle cx="24" cy="24" r="21" fill="#261e0d" stroke="#ffd25a" stroke-width="2"/>
   <rect x="16" y="13" width="16" height="23" rx="6" fill="#e6b032" stroke="#fff0b3" stroke-width="1.8"/>
   <circle cx="24" cy="18" r="2.2" fill="#261e0d"/>
   <path d="M20 25h8M20 29h6" stroke="#4f3708" stroke-width="2" stroke-linecap="round"/>`,
  // 13: 절대영도 프로토콜 / 전투 아드레날린 (냉기/아드레날린 코어)
  `<circle cx="24" cy="24" r="21" fill="#0e222e" stroke="#66f2ff" stroke-width="2.2"/>
   <polygon points="24,7 36,15 36,33 24,41 12,33 12,15" fill="#145675" stroke="#a8f8ff" stroke-width="1.8"/>
   <circle cx="24" cy="24" r="6" fill="#d9ffff"/>`,
  // 14: 네이팜 하운드 / 자동 제세동기 (불사 심장/화염 코어)
  `<circle cx="24" cy="24" r="21" fill="#2b120d" stroke="#ff9040" stroke-width="2.2"/>
   <path d="M24 10l11 14-11 14-11-14z" fill="#ff5524" stroke="#ffd17d" stroke-width="1.8"/>
   <path d="M15 24h5l2-5 4 10 2-5h5" fill="none" stroke="#fff8d6" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`,
  // 15: 레일건 볼트 / 오버드라이브 코어 (플라즈마 코어)
  `<circle cx="24" cy="24" r="21" fill="#1e112e" stroke="#e2a8ff" stroke-width="2.2"/>
   <circle cx="24" cy="24" r="12" fill="none" stroke="#c870ff" stroke-width="2.2" stroke-dasharray="5 3"/>
   <polygon points="24,10 28,20 38,24 28,28 24,38 20,28 10,24 20,20" fill="#f3d9ff"/>`
];

export const sigil = (i, cls = '') =>
  '<i class="item ' + cls + '" aria-hidden="true"><svg viewBox="0 0 48 48" width="100%" height="100%">' +
  (emblemDefs[i] || emblemDefs[0]) + '</svg></i>';
