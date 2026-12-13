import { seedRandom } from './engine.js';
import { areas, layouts } from './book.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function roundRect(c, x, y, w, h, r, fill, stroke, lw = 2) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
}

function octagonPath(c, L, inset = 0) {
  const rx = L.rx - inset, ry = L.ry - inset, cut = L.cut - inset * 1.414;
  const cx = L.cx, cy = L.cy;
  const dx = Math.max(0, cut - ry), dy = Math.max(0, cut - rx);
  c.beginPath();
  c.moveTo(cx - dx, cy - ry);
  c.lineTo(cx + dx, cy - ry);
  c.lineTo(cx + rx, cy - dy);
  c.lineTo(cx + rx, cy + dy);
  c.lineTo(cx + dx, cy + ry);
  c.lineTo(cx - dx, cy + ry);
  c.lineTo(cx - rx, cy + dy);
  c.lineTo(cx - rx, cy - dy);
  c.closePath();
}

// 16개 스테이지 테마·지형 맞춤형 아레나 배경 생성
function buildMap(area) {
  const L = layouts[area];
  const info = areas[area];
  const cv = makeCanvas(L.w, L.h);
  const c = cv.getContext('2d');
  const rng = seedRandom(9101 + area * 777);
  const accent = info.color;

  if (L.shape === 'bridge') {
    buildBridgeMap(c, L, area, accent, rng);
  } else if (L.shape === 'infinite') {
    buildInfiniteTunnelMap(c, L, area, accent, rng);
  } else if (L.shape === 'circle') {
    buildCircleMap(c, L, area, accent, rng);
  } else if (L.shape === 'octagon') {
    buildOctagonMap(c, L, area, accent, rng);
  } else {
    buildPierMap(c, L, area, accent, rng);
  }

  return cv;
}

// 1) 길쭉한 고속도로 / 양 끝이 끊어진 붕괴 중앙 대교
function buildBridgeMap(c, L, area, accent, rng) {
  const { w, h, cx, cy, rx, ry, brokenEnds } = L;

  // 배경 심연(어두운 강물 / 고가 아래 도심)
  const abyss = c.createLinearGradient(0, 0, 0, h);
  abyss.addColorStop(0, brokenEnds ? '#040912' : '#080a0e');
  abyss.addColorStop(0.5, brokenEnds ? '#091524' : '#0c0f14');
  abyss.addColorStop(1, brokenEnds ? '#040912' : '#080a0e');
  c.fillStyle = abyss;
  c.fillRect(0, 0, w, h);

  if (brokenEnds) {
    // 어두운 강물 물결 반사
    c.strokeStyle = 'rgba(72, 130, 175, 0.14)';
    c.lineWidth = 2;
    for (let i = 0; i < 90; i++) {
      const wx = rng() * w, wy = rng() * h, wl = 30 + rng() * 90;
      c.beginPath(); c.moveTo(wx, wy); c.lineTo(wx + wl, wy); c.stroke();
    }
  }

  // 다리/도로 상판 클리핑 영역 (붕괴 대교는 양 끝이 거칠게 부서진 절벽 형태!)
  const leftX = cx - rx, rightX = cx + rx, topY = cy - ry, botY = cy + ry;
  c.save();
  c.beginPath();
  if (brokenEnds) {
    c.moveTo(leftX + 18, topY);
    c.lineTo(rightX - 18, topY);
    // 오른쪽 끊어진 콘크리트 단면
    const steps = 12;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const y = topY + (botY - topY) * t;
      const jag = Math.sin(i * 2.3) * 28 + (rng() - 0.5) * 26;
      c.lineTo(rightX - 10 + jag, y);
    }
    c.lineTo(leftX + 18, botY);
    // 왼쪽 끊어진 콘크리트 단면
    for (let i = steps; i >= 0; i--) {
      const t = i / steps;
      const y = topY + (botY - topY) * t;
      const jag = Math.sin(i * 2.7 + 1) * 28 + (rng() - 0.5) * 26;
      c.lineTo(leftX + 10 + jag, y);
    }
    c.closePath();
  } else {
    c.rect(leftX, topY, rx * 2, ry * 2);
  }
  // 다리 그림자
  c.shadowColor = 'rgba(0,0,0,0.85)';
  c.shadowBlur = 32;
  c.shadowOffsetY = 18;
  c.fillStyle = '#1b1f25';
  c.fill();
  c.shadowBlur = 0; c.shadowOffsetY = 0;
  c.clip();

  // 아스팔트 그라데이션 & 노이즈
  const roadGrad = c.createLinearGradient(0, topY, 0, botY);
  roadGrad.addColorStop(0, '#171b21');
  roadGrad.addColorStop(0.5, '#232830');
  roadGrad.addColorStop(1, '#161a20');
  c.fillStyle = roadGrad;
  c.fillRect(leftX - 40, topY, rx * 2 + 80, ry * 2);

  for (let i = 0; i < 950; i++) {
    c.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.18)';
    const s = 1 + rng() * 3.2;
    c.fillRect(leftX + rng() * (rx * 2), topY + rng() * (ry * 2), s, s);
  }

  // 중앙 이중 황색 차선 + 백색 점선
  c.fillStyle = 'rgba(225, 172, 48, 0.42)';
  c.fillRect(leftX - 30, cy - 9, rx * 2 + 60, 5);
  c.fillRect(leftX - 30, cy + 4, rx * 2 + 60, 5);
  c.fillStyle = 'rgba(228, 232, 236, 0.25)';
  for (let x = leftX + 40; x < rightX - 40; x += 120) {
    c.fillRect(x, cy - ry * 0.52, 62, 5);
    c.fillRect(x, cy + ry * 0.52 - 5, 62, 5);
  }

  // 도로 균열 & 탄흔
  c.strokeStyle = 'rgba(6, 8, 12, 0.65)';
  c.lineWidth = 2;
  for (let i = 0; i < 42; i++) {
    let x = leftX + 60 + rng() * (rx * 2 - 120), y = topY + 30 + rng() * (ry * 2 - 60);
    c.beginPath(); c.moveTo(x, y);
    for (let s = 0; s < 4; s++) { x += (rng() - 0.5) * 60; y += (rng() - 0.5) * 42; c.lineTo(x, y); }
    c.stroke();
  }

  // 바닥 스텐실
  c.font = '900 38px "Apple SD Gothic Neo", sans-serif';
  c.fillStyle = brokenEnds ? 'rgba(255, 156, 59, 0.16)' : 'rgba(235, 190, 72, 0.15)';
  c.textAlign = 'center';
  c.fillText(brokenEnds ? 'COLLAPSED CENTRAL BRIDGE · DANGER' : 'QUARANTINE HIGHWAY 04', cx, cy - 58);
  c.restore();

  // 상·하단 난간 / 콘크리트 방호벽
  for (const wy of [topY - 18, botY]) {
    c.fillStyle = '#2c323a';
    c.fillRect(leftX, wy, rx * 2, 18);
    c.strokeStyle = '#0e1116'; c.lineWidth = 2;
    c.strokeRect(leftX, wy, rx * 2, 18);
    for (let x = leftX + 18; x < rightX - 40; x += 110) {
      c.fillStyle = accent;
      c.globalAlpha = 0.72;
      c.fillRect(x, wy + 5, 26, 7);
      c.globalAlpha = 1;
    }
  }

  if (brokenEnds) {
    // 양 끝 끊어진 철근 & 추락 경고 띠
    c.strokeStyle = '#7c858e';
    c.lineWidth = 3;
    for (let y = topY + 24; y < botY - 20; y += 28) {
      const lenL = 22 + rng() * 38, lenR = 22 + rng() * 38;
      c.beginPath(); c.moveTo(leftX + 18, y); c.lineTo(leftX - lenL, y + (rng() - 0.5) * 14); c.stroke();
      c.beginPath(); c.moveTo(rightX - 18, y); c.lineTo(rightX + lenR, y + (rng() - 0.5) * 14); c.stroke();
    }
    // 양 끝 황흑 경고 사선
    for (const ex of [leftX + 26, rightX - 42]) {
      for (let y = topY + 12; y < botY - 18; y += 26) {
        c.fillStyle = (Math.floor(y / 26) % 2 === 0) ? '#f0b429' : '#16181c';
        c.fillRect(ex, y, 16, 20);
      }
    }
  } else {
    // 4번 국도 양 끝 콘크리트 바리케이드 봉쇄
    for (const ex of [leftX - 24, rightX]) {
      for (let y = topY + 10; y < botY - 50; y += 78) {
        roundRect(c, ex, y, 24, 68, 4, '#363c44', '#101318', 2);
        c.fillStyle = '#e69d2e'; c.fillRect(ex + 6, y + 14, 12, 16);
      }
    }
  }
}

// 2) 무한 반복 지하 통로 (동결 지하철 3호선 / 하수 처리장 / 화염 소각장 지하로)
// 가로폭 1280px 기준 좌우 끝이 100% 이음새 없이 반복되도록 설계!
function buildInfiniteTunnelMap(c, L, area, accent, rng) {
  const { w, h, cy, ry } = L;
  const topY = cy - ry, botY = cy + ry;
  const isIce = area === 1, isToxic = area === 3, isFire = area === 13;

  // 어두운 터널 외벽 배경
  c.fillStyle = isIce ? '#070e16' : isToxic ? '#071009' : '#120706';
  c.fillRect(0, 0, w, h);

  // 통로 바닥
  const floorGrad = c.createLinearGradient(0, topY, 0, botY);
  if (isIce) {
    floorGrad.addColorStop(0, '#0f1c28'); floorGrad.addColorStop(0.5, '#192938'); floorGrad.addColorStop(1, '#0f1c28');
  } else if (isToxic) {
    floorGrad.addColorStop(0, '#111d14'); floorGrad.addColorStop(0.5, '#1a281c'); floorGrad.addColorStop(1, '#111d14');
  } else {
    floorGrad.addColorStop(0, '#22110e'); floorGrad.addColorStop(0.5, '#2e1813'); floorGrad.addColorStop(1, '#22110e');
  }
  c.fillStyle = floorGrad;
  c.fillRect(0, topY, w, ry * 2);

  // 반복 격자 타일 / 그레이팅 (64px 간격 -> 1280의 정확한 약수!)
  c.strokeStyle = isIce ? 'rgba(115, 200, 245, 0.09)' : isToxic ? 'rgba(155, 240, 65, 0.08)' : 'rgba(255, 110, 45, 0.1)';
  c.lineWidth = 1.5;
  for (let x = 0; x <= w; x += 64) { c.beginPath(); c.moveTo(x, topY); c.lineTo(x, botY); c.stroke(); }
  for (let y = topY; y <= botY; y += 64) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }

  // 상·하단 테마 수로 / 선로 / 용암 화덕 (100% 심리스 타일링)
  for (const side of [-1, 1]) {
    const channelY = side < 0 ? topY - 74 : botY + 14;
    if (isIce) {
      // 지하철 선로 & 노란 안전선
      c.fillStyle = '#060a10'; c.fillRect(0, channelY, w, 60);
      c.fillStyle = '#253545';
      for (let x = 0; x < w; x += 32) c.fillRect(x + 8, channelY + 6, 10, 48);
      c.fillStyle = '#68859e'; c.fillRect(0, channelY + 14, w, 4); c.fillRect(0, channelY + 42, w, 4);
      c.fillStyle = 'rgba(235, 196, 65, 0.48)';
      c.fillRect(0, side < 0 ? topY + 6 : botY - 14, w, 8);
    } else if (isToxic) {
      // 발광 독성 하수 수로
      c.fillStyle = '#122911'; c.fillRect(0, channelY, w, 60);
      c.fillStyle = 'rgba(148, 245, 42, 0.34)'; c.fillRect(0, channelY + 10, w, 40);
      c.fillStyle = 'rgba(205, 255, 112, 0.45)';
      for (let x = 40; x < w; x += 160) {
        c.beginPath(); c.arc(x, channelY + 30, 12, 0, Math.PI * 2); c.fill();
      }
    } else {
      // 화염 소각장 지하로: 붉게 타오르는 용암 화덕 & 철제 배기구
      c.fillStyle = '#260b07'; c.fillRect(0, channelY, w, 60);
      const lg = c.createLinearGradient(0, channelY, 0, channelY + 60);
      lg.addColorStop(0, '#ff3b14'); lg.addColorStop(0.5, '#ff9824'); lg.addColorStop(1, '#c9220e');
      c.fillStyle = lg; c.globalAlpha = 0.72;
      c.fillRect(0, channelY + 8, w, 44);
      c.globalAlpha = 1;
      // 용암 위 철제 그레이트 바 (64px 반복)
      c.fillStyle = '#1f1412';
      for (let x = 0; x < w; x += 64) c.fillRect(x, channelY + 4, 14, 52);
    }
  }

  // 반복 터널 아치 기둥 & 유도등 (320px 간격 -> 1280에 정확히 4회 반복!)
  for (let x = 160; x < w; x += 320) {
    // 바닥 중앙 격자 배수구 / 화염 배기구
    if (isFire) {
      roundRect(c, x - 52, cy - 34, 104, 68, 6, '#1a0d0b', '#ff572288', 2);
      c.fillStyle = 'rgba(255, 105, 32, 0.38)';
      for (let gx = x - 40; gx <= x + 36; gx += 16) c.fillRect(gx, cy - 26, 8, 52);
    } else if (isToxic) {
      c.beginPath(); c.arc(x, cy, 42, 0, Math.PI * 2);
      c.fillStyle = 'rgba(138, 240, 42, 0.14)'; c.fill();
      c.strokeStyle = 'rgba(168, 255, 48, 0.32)'; c.lineWidth = 2.5; c.stroke();
    } else {
      c.beginPath(); c.arc(x, cy, 38, 0, Math.PI * 2);
      c.fillStyle = 'rgba(110, 215, 255, 0.1)'; c.fill();
    }
    // 벽면 아치 버팀목 & 비상등
    for (const wy of [topY - 14, botY - 2]) {
      roundRect(c, x - 26, wy, 52, 16, 4, '#272c34', '#0b0e12', 2);
      c.fillStyle = accent;
      c.fillRect(x - 10, wy + 5, 20, 6);
    }
  }

  // 상·하 벽 경계선
  c.strokeStyle = accent;
  c.globalAlpha = 0.52;
  c.lineWidth = 3;
  c.beginPath(); c.moveTo(0, topY); c.lineTo(w, topY); c.moveTo(0, botY); c.lineTo(w, botY); c.stroke();
  c.globalAlpha = 1;
}

// 3) 원형 아레나 (옥상 헬기장 / 발전소 터빈실 / 그라운드 제로 방공호 / 최종 봉쇄 코어)
function buildCircleMap(c, L, area, accent, rng) {
  const { w, h, cx, cy, r } = L;

  // 외곽 깊은 어둠/심연
  const abyss = c.createRadialGradient(cx, cy, r * 0.85, cx, cy, w * 0.55);
  abyss.addColorStop(0, '#121018');
  abyss.addColorStop(0.65, '#07080d');
  abyss.addColorStop(1, '#030407');
  c.fillStyle = abyss;
  c.fillRect(0, 0, w, h);

  // 외곽 강철 지지 빔 (8방향)
  c.strokeStyle = '#1b1f26';
  c.lineWidth = 22;
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    c.beginPath(); c.moveTo(cx + Math.cos(a) * (r - 10), cy + Math.sin(a) * (r - 10));
    c.lineTo(cx + Math.cos(a) * (w * 0.6), cy + Math.sin(a) * (w * 0.6)); c.stroke();
  }

  // 원형 플랫폼 클리핑
  c.save();
  c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2);
  c.shadowColor = 'rgba(0,0,0,0.9)'; c.shadowBlur = 40;
  c.fillStyle = area === 4 ? '#171526' : area === 2 ? '#232024' : '#231318';
  c.fill();
  c.shadowBlur = 0;
  c.clip();

  const deck = c.createRadialGradient(cx, cy, 80, cx, cy, r);
  if (area === 4) { deck.addColorStop(0, '#231f38'); deck.addColorStop(1, '#12101e'); }
  else if (area === 2) { deck.addColorStop(0, '#2d292d'); deck.addColorStop(1, '#18161a'); }
  else { deck.addColorStop(0, '#32161d'); deck.addColorStop(1, '#15090d'); }
  c.fillStyle = deck;
  c.fillRect(cx - r, cy - r, r * 2, r * 2);

  // 동심원 & 방사선 패널 라인
  c.strokeStyle = 'rgba(255,255,255,0.05)';
  c.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); c.stroke();
  }

  if (area === 2) {
    // 중앙병원 옥상 헬기장: 대형 황색 H 마크
    c.beginPath(); c.arc(cx, cy, 240, 0, Math.PI * 2);
    c.strokeStyle = 'rgba(242, 185, 52, 0.42)'; c.lineWidth = 16; c.stroke();
    c.fillStyle = 'rgba(242, 185, 52, 0.36)';
    c.fillRect(cx - 88, cy - 120, 32, 240);
    c.fillRect(cx + 56, cy - 120, 32, 240);
    c.fillRect(cx - 88, cy - 16, 176, 32);
  } else if (area === 4) {
    // 발전소 터빈실: 보랏빛 동심원 터빈 코일
    for (const rr of [130, 230, 340, 440]) {
      c.beginPath(); c.arc(cx, cy, rr, 0, Math.PI * 2);
      c.strokeStyle = 'rgba(185, 112, 255, 0.3)'; c.lineWidth = rr === 230 ? 9 : 3; c.stroke();
    }
  } else {
    // 방공호 / 최종 봉쇄 코어: 거대 적색 방폭 격벽 링
    for (const rr of [140, 270, 410]) {
      c.beginPath(); c.arc(cx, cy, rr, 0, Math.PI * 2);
      c.strokeStyle = rr === 270 ? 'rgba(255, 46, 76, 0.46)' : 'rgba(245, 194, 86, 0.25)';
      c.lineWidth = rr === 270 ? 12 : 4; c.stroke();
    }
  }
  c.restore();

  // 원형 플랫폼 외곽 방호 림 & 비상 비콘 12개
  c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2);
  c.strokeStyle = '#383d46'; c.lineWidth = 14; c.stroke();
  c.beginPath(); c.arc(cx, cy, r - 6, 0, Math.PI * 2);
  c.strokeStyle = accent; c.globalAlpha = 0.65; c.lineWidth = 3; c.stroke();
  c.globalAlpha = 1;
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    const bx = cx + Math.cos(a) * (r + 1), by = cy + Math.sin(a) * (r + 1);
    c.beginPath(); c.arc(bx, by, 7, 0, Math.PI * 2);
    c.fillStyle = accent; c.fill();
  }
}

// 4) 팔각형 격리 실험실 / 화학 정유소 / 변전소 코어 / 유전자 배양동
function buildOctagonMap(c, L, area, accent, rng) {
  const { w, h, cx, cy, rx, ry } = L;

  // 어두운 외부 격리 구덩이
  c.fillStyle = '#06080c';
  c.fillRect(0, 0, w, h);

  // 팔각형 플랫폼 클리핑
  c.save();
  octagonPath(c, L, 0);
  c.shadowColor = 'rgba(0,0,0,0.9)'; c.shadowBlur = 36;
  c.fillStyle = '#181422';
  c.fill();
  c.shadowBlur = 0;
  c.clip();

  const bg = c.createRadialGradient(cx, cy, 90, cx, cy, Math.max(rx, ry));
  if (area === 11) { bg.addColorStop(0, '#1e281a'); bg.addColorStop(1, '#10160e'); }
  else if (area === 12) { bg.addColorStop(0, '#221c33'); bg.addColorStop(1, '#110e1c'); }
  else { bg.addColorStop(0, '#27192d'); bg.addColorStop(1, '#120b17'); }
  c.fillStyle = bg;
  c.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);

  // 연구실/정유소 바닥 격자
  c.strokeStyle = accent + '22';
  c.lineWidth = 1.5;
  for (let x = cx - rx; x <= cx + rx; x += 68) { c.beginPath(); c.moveTo(x, cy - ry); c.lineTo(x, cy + ry); c.stroke(); }
  for (let y = cy - ry; y <= cy + ry; y += 68) { c.beginPath(); c.moveTo(cx - rx, y); c.lineTo(cx + rx, y); c.stroke(); }

  // 중앙 팔각형 코어 마크
  octagonPath(c, L, 240);
  c.strokeStyle = accent + '55'; c.lineWidth = 5; c.stroke();
  c.beginPath(); c.arc(cx, cy, 110, 0, Math.PI * 2);
  c.strokeStyle = accent + '44'; c.lineWidth = 3; c.stroke();

  c.font = '900 34px "Apple SD Gothic Neo", sans-serif';
  c.fillStyle = accent + '2a';
  c.textAlign = 'center';
  c.fillText('SECTOR ' + String(area + 1).padStart(2, '0') + ' · CONTAINMENT DECK', cx, cy + 12);
  c.restore();

  // 팔각형 외곽 강철 방호벽
  octagonPath(c, L, 0);
  c.strokeStyle = '#303640'; c.lineWidth = 16; c.stroke();
  octagonPath(c, L, 6);
  c.strokeStyle = accent; c.globalAlpha = 0.62; c.lineWidth = 3; c.stroke();
  c.globalAlpha = 1;
}

// 5) 항구 부두 / 침수 주차장 / 냉동 창고 (고체 장애물 기둥/컨테이너 포함!)
function buildPierMap(c, L, area, accent, rng) {
  const { w, h, cx, cy, rx, ry, pillars = [] } = L;
  const leftX = cx - rx, topY = cy - ry;
  const isDock = area === 5, isGarage = area === 8, isCold = area === 10;

  // 외곽 어두운 바다 / 침수 영역
  c.fillStyle = isDock ? '#06101a' : isCold ? '#07111a' : '#080b10';
  c.fillRect(0, 0, w, h);
  if (isDock) {
    c.strokeStyle = 'rgba(72, 138, 185, 0.14)'; c.lineWidth = 2;
    for (let i = 0; i < 80; i++) {
      const wx = rng() * w, wy = rng() * h;
      c.beginPath(); c.moveTo(wx, wy); c.lineTo(wx + 40 + rng() * 60, wy); c.stroke();
    }
  }

  // 부두 / 창고 바닥
  roundRect(c, leftX, topY, rx * 2, ry * 2, 14, isDock ? '#251c19' : isCold ? '#162430' : '#1b2026', '#333a44', 12);

  // 바닥 구획선
  c.strokeStyle = isDock ? 'rgba(242, 175, 58, 0.22)' : isCold ? 'rgba(110, 215, 255, 0.15)' : 'rgba(210, 220, 230, 0.14)';
  c.lineWidth = 3;
  for (let x = leftX + 120; x < leftX + rx * 2 - 80; x += 220) {
    c.beginPath(); c.moveTo(x, topY + 24); c.lineTo(x, topY + 130); c.stroke();
    c.beginPath(); c.moveTo(x, topY + ry * 2 - 130); c.lineTo(x, topY + ry * 2 - 24); c.stroke();
  }

  if (isGarage) {
    // 침수된 물웅덩이 반사
    for (let i = 0; i < 14; i++) {
      const px = leftX + 100 + rng() * (rx * 2 - 200), py = topY + 80 + rng() * (ry * 2 - 160), pr = 40 + rng() * 75;
      const wg = c.createRadialGradient(px, py, 6, px, py, pr);
      wg.addColorStop(0, 'rgba(54, 217, 184, 0.16)'); wg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = wg; c.beginPath(); c.arc(px, py, pr, 0, Math.PI * 2); c.fill();
    }
  }

  // 경계 경고 라인
  c.strokeStyle = accent; c.globalAlpha = 0.55; c.lineWidth = 3;
  c.strokeRect(leftX + 6, topY + 6, rx * 2 - 12, ry * 2 - 12);
  c.globalAlpha = 1;

  // 실제 충돌하는 고체 기둥 / 컨테이너 / 냉동 선반 그리기!
  for (const pl of pillars) {
    const px = pl.x - pl.w * 0.5, py = pl.y - pl.h * 0.5;
    // 그림자
    c.fillStyle = 'rgba(0,0,0,0.58)';
    c.fillRect(px + 8, py + 12, pl.w, pl.h);
    // 본체
    const fill = isDock ? '#6e2a1e' : isCold ? '#294961' : '#353c45';
    roundRect(c, px, py, pl.w, pl.h, 6, fill, '#0d1015', 3);
    // 디테일 (컨테이너 골 / 주차장 황흑 띠 / 냉동 서리)
    if (isDock) {
      c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 3;
      for (let gx = px + 16; gx < px + pl.w - 10; gx += 16) {
        c.beginPath(); c.moveTo(gx, py + 6); c.lineTo(gx, py + pl.h - 6); c.stroke();
      }
      c.strokeStyle = '#ff6424'; c.lineWidth = 2; c.strokeRect(px + 4, py + 4, pl.w - 8, pl.h - 8);
    } else if (isGarage) {
      c.fillStyle = '#f0b429';
      c.fillRect(px + 6, py + pl.h - 14, pl.w - 12, 8);
    } else {
      c.strokeStyle = '#7ce6ff'; c.lineWidth = 2;
      c.strokeRect(px + 5, py + 5, pl.w - 10, pl.h - 10);
    }
  }
}

export function buildMaps() {
  const maps = {};
  for (let i = 0; i < layouts.length; i++) maps['map-' + i] = buildMap(i);
  return maps;
}
