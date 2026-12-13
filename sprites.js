import { W, H, seedRandom } from './engine.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function fillRoundRect(ctx, x, y, w, h, r, fill, stroke, lw = 2) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

// 16개 스테이지 절차적 고해상도 아레나 맵 생성 (1680 x 1120)
function buildMap(area) {
  const cv = makeCanvas(W, H);
  const c = cv.getContext('2d');
  const rng = seedRandom(9101 + area * 777);
  const theme = area % 8;
  const abyss = area >= 8;

  if (theme === 0) {
    // 1장: 봉쇄된 4번 국도 (젖은 아스팔트 + 중앙선 + 바리케이드 + 탄흔)
    const bg = c.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, W * 0.65);
    bg.addColorStop(0, '#22262b');
    bg.addColorStop(0.65, '#171a1f');
    bg.addColorStop(1, '#0d1014');
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);

    // 아스팔트 노이즈 및 균열
    for (let i = 0; i < 900; i++) {
      c.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.028)' : 'rgba(0,0,0,0.16)';
      const s = 1 + rng() * 3.5;
      c.fillRect(rng() * W, rng() * H, s, s);
    }

    // 차선 (이중 황색 중앙선 + 점선)
    c.fillStyle = 'rgba(218, 165, 48, 0.34)';
    c.fillRect(0, H / 2 - 11, W, 6);
    c.fillRect(0, H / 2 + 5, W, 6);
    c.fillStyle = 'rgba(220, 224, 228, 0.22)';
    for (let x = 80; x < W - 80; x += 130) {
      c.fillRect(x, H / 2 - 220, 68, 6);
      c.fillRect(x, H / 2 + 214, 68, 6);
    }

    // 도로 균열 & 기름/혈흔 자국
    c.strokeStyle = 'rgba(7, 9, 12, 0.65)';
    c.lineWidth = 2;
    for (let i = 0; i < 34; i++) {
      let x = 140 + rng() * (W - 280), y = 120 + rng() * (H - 240);
      c.beginPath(); c.moveTo(x, y);
      for (let s = 0; s < 5; s++) { x += (rng() - 0.5) * 65; y += (rng() - 0.5) * 55; c.lineTo(x, y); }
      c.stroke();
    }
    for (let i = 0; i < 18; i++) {
      const rx = 180 + rng() * (W - 360), ry = 150 + rng() * (H - 300), rr = 18 + rng() * 44;
      const g = c.createRadialGradient(rx, ry, 2, rx, ry, rr);
      g.addColorStop(0, i % 3 === 0 ? 'rgba(72, 16, 16, 0.38)' : 'rgba(8, 10, 14, 0.42)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(rx, ry, rr, 0, Math.PI * 2); c.fill();
    }

    // 격리구역 스텐실 텍스트
    c.save();
    c.font = '900 44px "Apple SD Gothic Neo", sans-serif';
    c.fillStyle = 'rgba(235, 190, 72, 0.14)';
    c.textAlign = 'center';
    c.fillText('QUARANTINE ZONE · SECTOR 04', W / 2, H / 2 - 80);
    c.fillText('출입 통제 구역', W / 2, H / 2 + 125);
    c.restore();

    // 외곽 방호벽(콘크리트 바리케이드) & 경고 사선
    drawPerimeter(c, '#2d3238', '#d99b26', '#14171c');
  } else if (theme === 1) {
    // 2장: 동결된 지하철 3호선 (타일 바닥 + 선로 + 냉기 서리)
    const bg = c.createRadialGradient(W / 2, H / 2, 140, W / 2, H / 2, W * 0.65);
    bg.addColorStop(0, '#182430');
    bg.addColorStop(0.65, '#101922');
    bg.addColorStop(1, '#080e15');
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);

    // 타일 격자
    c.strokeStyle = 'rgba(130, 195, 235, 0.08)';
    c.lineWidth = 1.5;
    for (let x = 0; x < W; x += 64) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
    for (let y = 0; y < H; y += 64) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }

    // 상·하단 지하철 선로 및 노란 안전선
    for (const ty of [72, H - 72]) {
      c.fillStyle = '#070b10';
      c.fillRect(0, ty - 42, W, 84);
      c.fillStyle = '#24313d';
      for (let x = 20; x < W; x += 36) c.fillRect(x, ty - 34, 10, 68);
      c.fillStyle = '#5f7b91';
      c.fillRect(0, ty - 22, W, 5);
      c.fillRect(0, ty + 17, W, 5);
    }
    c.fillStyle = 'rgba(235, 196, 65, 0.42)';
    c.fillRect(110, 118, W - 220, 10);
    c.fillRect(110, H - 128, W - 220, 10);

    // 서리 패치
    for (let i = 0; i < 24; i++) {
      const rx = 180 + rng() * (W - 360), ry = 170 + rng() * (H - 340), rr = 35 + rng() * 75;
      const g = c.createRadialGradient(rx, ry, 4, rx, ry, rr);
      g.addColorStop(0, 'rgba(120, 220, 255, 0.14)');
      g.addColorStop(1, 'rgba(120, 220, 255, 0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(rx, ry, rr, 0, Math.PI * 2); c.fill();
    }

    c.save();
    c.font = '900 40px "Apple SD Gothic Neo", sans-serif';
    c.fillStyle = 'rgba(125, 215, 255, 0.14)';
    c.textAlign = 'center';
    c.fillText('LINE 3 · SUBZERO TRANSFER', W / 2, H / 2 - 12);
    c.restore();

    drawPerimeter(c, '#20303d', '#49c5eb', '#0b131c');
  } else if (theme === 2) {
    // 3장: 중앙병원 옥상 헬기장 (콘크리트 슬래브 + 대형 H 헬기패드 + 적색 비상등)
    const bg = c.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, W * 0.68);
    bg.addColorStop(0, '#272326');
    bg.addColorStop(0.62, '#1a171b');
    bg.addColorStop(1, '#0e0b10');
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);

    // 콘크리트 패널 이음새
    c.strokeStyle = 'rgba(0, 0, 0, 0.32)';
    c.lineWidth = 2;
    for (let x = 0; x < W; x += 120) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
    for (let y = 0; y < H; y += 120) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }

    // 대형 헬기장 원 & H 마크
    c.save();
    c.translate(W / 2, H / 2);
    c.beginPath();
    c.arc(0, 0, 265, 0, Math.PI * 2);
    c.strokeStyle = 'rgba(242, 185, 52, 0.36)';
    c.lineWidth = 18;
    c.stroke();

    c.beginPath();
    c.arc(0, 0, 232, 0, Math.PI * 2);
    c.strokeStyle = 'rgba(240, 235, 224, 0.22)';
    c.lineWidth = 5;
    c.setLineDash([24, 16]);
    c.stroke();
    c.setLineDash([]);

    // H 글자
    c.fillStyle = 'rgba(242, 185, 52, 0.34)';
    c.fillRect(-95, -130, 34, 260);
    c.fillRect(61, -130, 34, 260);
    c.fillRect(-95, -18, 190, 36);
    c.restore();

    // 탄흔
    for (let i = 0; i < 20; i++) {
      const rx = 180 + rng() * (W - 360), ry = 160 + rng() * (H - 320), rr = 22 + rng() * 52;
      const g = c.createRadialGradient(rx, ry, 2, rx, ry, rr);
      g.addColorStop(0, 'rgba(30, 8, 12, 0.45)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(rx, ry, rr, 0, Math.PI * 2); c.fill();
    }

    drawPerimeter(c, '#2e2428', '#ff3b45', '#150d10');
  } else if (theme === 3) {
    // 4장: 오염된 하수 처리장 (어두운 콘크리트 + 철제 격자 + 발광 독성 슬러지 수로)
    const bg = c.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, W * 0.66);
    bg.addColorStop(0, '#19241a');
    bg.addColorStop(0.65, '#111a13');
    bg.addColorStop(1, '#090f0a');
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);

    // 철제 그레이팅 격자
    c.strokeStyle = 'rgba(130, 210, 85, 0.07)';
    c.lineWidth = 1.5;
    for (let x = 0; x < W; x += 48) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
    for (let y = 0; y < H; y += 48) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }

    // 독성 폐수 수로 (상·하)
    for (const sy of [165, H - 165]) {
      c.fillStyle = 'rgba(118, 224, 34, 0.16)';
      c.fillRect(140, sy - 24, W - 280, 48);
      c.strokeStyle = 'rgba(168, 255, 48, 0.34)';
      c.lineWidth = 2;
      c.strokeRect(140, sy - 24, W - 280, 48);
    }
    // 독성 웅덩이
    for (let i = 0; i < 16; i++) {
      const rx = 200 + rng() * (W - 400), ry = 210 + rng() * (H - 420), rr = 26 + rng() * 58;
      const g = c.createRadialGradient(rx, ry, 4, rx, ry, rr);
      g.addColorStop(0, 'rgba(150, 245, 42, 0.22)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(rx, ry, rr, 0, Math.PI * 2); c.fill();
    }
    c.save();
    c.font = '900 40px "Apple SD Gothic Neo", sans-serif';
    c.fillStyle = 'rgba(168, 255, 48, 0.15)';
    c.textAlign = 'center';
    c.fillText('TOXIC TREATMENT · SECTOR 04', W / 2, H / 2 - 10);
    c.restore();
    drawPerimeter(c, '#213022', '#a8ff2e', '#0c140d');
  } else if (theme === 4) {
    // 5장: 정전된 발전소 터빈실 (고압 코일 링 + 보랏빛 전력 도관)
    const bg = c.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, W * 0.68);
    bg.addColorStop(0, '#1c192b');
    bg.addColorStop(0.65, '#12101f');
    bg.addColorStop(1, '#090712');
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);

    // 전력 케이블 라인
    c.strokeStyle = 'rgba(185, 112, 255, 0.22)';
    c.lineWidth = 4;
    for (const dy of [-180, 0, 180]) {
      c.beginPath(); c.moveTo(120, H / 2 + dy); c.lineTo(W - 120, H / 2 + dy); c.stroke();
    }
    // 중앙 터빈 원형 코일
    c.save();
    c.translate(W / 2, H / 2);
    for (const r of [140, 220, 300]) {
      c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2);
      c.strokeStyle = 'rgba(185, 112, 255, 0.24)';
      c.lineWidth = r === 220 ? 8 : 3;
      c.stroke();
    }
    c.restore();
    c.save();
    c.font = '900 38px "Apple SD Gothic Neo", sans-serif';
    c.fillStyle = 'rgba(195, 138, 255, 0.16)';
    c.textAlign = 'center';
    c.fillText('HIGH VOLTAGE · TURBINE HALL', W / 2, H / 2 + 12);
    c.restore();
    drawPerimeter(c, '#25213a', '#b970ff', '#0d0b17');
  } else if (theme === 5) {
    // 6장: 불타는 컨테이너 부두 (항구 야적장 구획선 + 그을린 화염 자국)
    const bg = c.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, W * 0.68);
    bg.addColorStop(0, '#2a1d19');
    bg.addColorStop(0.65, '#1b1311');
    bg.addColorStop(1, '#0e0908');
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);

    // 컨테이너 야적 구획 박스
    c.strokeStyle = 'rgba(242, 175, 58, 0.26)';
    c.lineWidth = 4;
    for (let x = 220; x < W - 360; x += 320) {
      c.strokeRect(x, 180, 220, 140);
      c.strokeRect(x, H - 320, 220, 140);
    }
    // 화염 그을음
    for (let i = 0; i < 20; i++) {
      const rx = 180 + rng() * (W - 360), ry = 160 + rng() * (H - 320), rr = 28 + rng() * 64;
      const g = c.createRadialGradient(rx, ry, 2, rx, ry, rr);
      g.addColorStop(0, 'rgba(255, 92, 28, 0.2)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(rx, ry, rr, 0, Math.PI * 2); c.fill();
    }
    c.save();
    c.font = '900 40px "Apple SD Gothic Neo", sans-serif';
    c.fillStyle = 'rgba(255, 128, 56, 0.16)';
    c.textAlign = 'center';
    c.fillText('HARBOR DOCKYARD · PIER 06', W / 2, H / 2 + 10);
    c.restore();
    drawPerimeter(c, '#33221c', '#ff6424', '#140c0a');
  } else if (theme === 6) {
    // 7장: 봉인된 생체 연구소 B5 (멸균 타일 + 마젠타 격리 격자)
    const bg = c.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, W * 0.68);
    bg.addColorStop(0, '#221828');
    bg.addColorStop(0.65, '#15101b');
    bg.addColorStop(1, '#0b0810');
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);

    c.strokeStyle = 'rgba(255, 86, 188, 0.11)';
    c.lineWidth = 1.5;
    for (let x = 0; x < W; x += 72) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
    for (let y = 0; y < H; y += 72) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }

    // 연구실 격리 챔버 링
    c.save();
    c.translate(W / 2, H / 2);
    c.strokeStyle = 'rgba(255, 69, 181, 0.32)';
    c.lineWidth = 6;
    c.strokeRect(-260, -160, 520, 320);
    c.beginPath(); c.arc(0, 0, 120, 0, Math.PI * 2); c.stroke();
    c.restore();

    c.save();
    c.font = '900 38px "Apple SD Gothic Neo", sans-serif';
    c.fillStyle = 'rgba(255, 92, 192, 0.17)';
    c.textAlign = 'center';
    c.fillText('BIO-CONTAINMENT LAB · B5', W / 2, H / 2 + 12);
    c.restore();
    drawPerimeter(c, '#2d1c33', '#ff45b5', '#120a16');
  } else {
    // 8장(최종): 그라운드 제로 · 최후의 방공호 (거대 원형 방폭 격벽 + 혈적색 경고 링)
    const bg = c.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, W * 0.68);
    bg.addColorStop(0, '#2b141a');
    bg.addColorStop(0.62, '#180c10');
    bg.addColorStop(1, '#0b0508');
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);

    c.save();
    c.translate(W / 2, H / 2);
    for (const r of [140, 260, 380]) {
      c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2);
      c.strokeStyle = r === 260 ? 'rgba(255, 46, 76, 0.42)' : 'rgba(245, 194, 86, 0.24)';
      c.lineWidth = r === 260 ? 12 : 4;
      c.stroke();
    }
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      c.beginPath(); c.moveTo(Math.cos(a) * 140, Math.sin(a) * 140); c.lineTo(Math.cos(a) * 380, Math.sin(a) * 380);
      c.strokeStyle = 'rgba(255, 46, 76, 0.22)'; c.lineWidth = 4; c.stroke();
    }
    c.restore();

    c.save();
    c.font = '900 42px "Apple SD Gothic Neo", sans-serif';
    c.fillStyle = 'rgba(255, 64, 88, 0.18)';
    c.textAlign = 'center';
    c.fillText('GROUND ZERO · FINAL BUNKER', W / 2, H / 2 + 12);
    c.restore();
    drawPerimeter(c, '#36161d', '#ff2e4c', '#15080b');
  }

  // 후반 구역(SECTOR 09~16): 심연 오염 오버레이 및 구역 스텐실 각인
  if (abyss) {
    c.save();
    c.fillStyle = 'rgba(10, 4, 14, 0.24)';
    c.fillRect(0, 0, W, H);
    c.font = '900 32px "Apple SD Gothic Neo", sans-serif';
    c.fillStyle = 'rgba(255, 78, 92, 0.22)';
    c.textAlign = 'center';
    c.fillText('DEEP QUARANTINE · SECTOR ' + String(area + 1).padStart(2, '0'), W / 2, H - 155);
    c.restore();
  }

  return cv;
}

function drawPerimeter(c, wallCol, accentCol, darkCol) {
  const padX = 116, padY = 98;
  c.save();
  // 외곽 어두운 띠
  c.fillStyle = 'rgba(4, 6, 9, 0.55)';
  c.fillRect(0, 0, W, padY);
  c.fillRect(0, H - padY, W, padY);
  c.fillRect(0, 0, padX, H);
  c.fillRect(W - padX, 0, padX, H);

  // 경계선 프레임
  c.strokeStyle = accentCol;
  c.globalAlpha = 0.45;
  c.lineWidth = 3;
  c.strokeRect(padX, padY, W - padX * 2, H - padY * 2);

  // 콘크리트 방호벽 블록
  c.globalAlpha = 1;
  for (let x = padX; x < W - padX - 40; x += 96) {
    fillRoundRect(c, x + 6, padY - 22, 82, 20, 4, wallCol, darkCol, 2);
    fillRoundRect(c, x + 6, H - padY + 2, 82, 20, 4, wallCol, darkCol, 2);
    c.fillStyle = accentCol;
    c.globalAlpha = 0.65;
    c.fillRect(x + 14, padY - 15, 16, 6);
    c.fillRect(x + 14, H - padY + 9, 16, 6);
    c.globalAlpha = 1;
  }
  for (let y = padY; y < H - padY - 40; y += 92) {
    fillRoundRect(c, padX - 22, y + 6, 20, 78, 4, wallCol, darkCol, 2);
    fillRoundRect(c, W - padX + 2, y + 6, 20, 78, 4, wallCol, darkCol, 2);
  }
  c.restore();
}

// 캐릭터 및 감염체 6프레임 스프라이트 시트 생성 (3x2 그리드)
function buildSheet(cols, rows, cellW, cellH, drawCell) {
  const cv = makeCanvas(cols * cellW, rows * cellH);
  const ctx = cv.getContext('2d');
  const rects = [];
  for (let i = 0; i < cols * rows; i++) {
    const col = i % cols, row = Math.floor(i / cols);
    const ox = col * cellW, oy = row * cellH;
    ctx.save();
    ctx.translate(ox + cellW / 2, oy + cellH * 0.86);
    drawCell(ctx, i, cellW, cellH);
    ctx.restore();
    rects.push([ox, oy, cellW, cellH]);
  }
  return { canvas: cv, rects };
}

// 생존자 그리기 (0:대기, 1:걷기1, 2:걷기2, 3:공격준비, 4:공격, 5:회피돌진)
function drawSurvivor(c, idx, isRanger) {
  const accent = isRanger ? '#4ef5c8' : '#ff6b42';
  const coat = isRanger ? '#253138' : '#5c3c24';
  const trim = isRanger ? '#3c4d57' : '#d96932';
  const pants = '#181c22';
  const skin = '#e6c1a3';

  const walk = idx === 1 ? 1 : idx === 2 ? -1 : 0;
  const dash = idx === 5;
  const prep = idx === 3;
  const swing = idx === 4;

  c.save();
  if (dash) { c.rotate(0.28); c.translate(6, -6); }
  else if (swing) { c.rotate(0.14); }
  else if (prep) { c.rotate(-0.14); }

  // 다리
  const legA = walk * 11, legB = -walk * 11;
  fillRoundRect(c, -16 + legA * 0.5, -34, 12, 32, 5, pants, '#0a0c10', 2);
  fillRoundRect(c, 4 + legB * 0.5, -34, 12, 32, 5, pants, '#0a0c10', 2);
  // 전투화
  fillRoundRect(c, -18 + legA * 0.6, -9, 16, 9, 3, '#101216', '#2b3038', 1.5);
  fillRoundRect(c, 3 + legB * 0.6, -9, 16, 9, 3, '#101216', '#2b3038', 1.5);

  // 백팩 / 장비
  fillRoundRect(c, -26, -78, 16, 36, 5, '#1b2024', '#0b0e12', 2);

  // 몸통 (전술 재킷 / 소방 방화복)
  fillRoundRect(c, -19, -82, 38, 52, 9, coat, '#0d1014', 2.4);
  // 방탄 조끼 / 반사 띠
  if (isRanger) {
    fillRoundRect(c, -15, -76, 30, 34, 5, '#192126', '#33444d', 1.8);
    // 시안 바이오 센서 LED
    c.fillStyle = accent;
    c.fillRect(-10, -73, 10, 3.5);
    c.fillRect(5, -67, 5, 5);
  } else {
    // 소방복 형광 주황 반사 띠
    c.fillStyle = trim;
    c.fillRect(-18, -56, 36, 6);
    c.fillRect(-18, -42, 36, 5);
    c.fillStyle = '#ffe38a';
    c.fillRect(-18, -54, 36, 2);
  }

  // 머리
  c.beginPath();
  c.arc(2, -97, 17, 0, Math.PI * 2);
  c.fillStyle = skin;
  c.fill();
  c.lineWidth = 2.2;
  c.strokeStyle = '#121418';
  c.stroke();

  // 머리카락
  c.beginPath();
  c.arc(0, -101, 18, Math.PI * 0.9, Math.PI * 2.15);
  c.fillStyle = isRanger ? '#171b20' : '#1c181d';
  c.fill();
  if (!isRanger) {
    // 흩날리는 단발
    c.beginPath();
    c.moveTo(-16, -100); c.lineTo(-24, -82); c.lineTo(-10, -86); c.closePath();
    c.fill();
  }
  // 눈빛
  c.fillStyle = '#0d1014';
  c.fillRect(6, -100, 4, 4);
  c.fillStyle = accent;
  c.fillRect(7, -99, 2, 2);

  // 무기 & 팔
  c.save();
  c.translate(10, -64);
  const wAngle = prep ? -1.3 : swing ? 0.55 : dash ? 0.25 : -0.25 + walk * 0.1;
  c.rotate(wAngle);

  if (isRanger) {
    // 전술 마체테 + 에너지 엣지
    fillRoundRect(c, -4, -6, 18, 12, 4, '#2b363d', '#0c1014', 2);
    c.beginPath();
    c.moveTo(12, -5); c.lineTo(54, -9); c.lineTo(62, -1); c.lineTo(12, 4); c.closePath();
    c.fillStyle = '#7c8c96'; c.fill();
    c.strokeStyle = '#101418'; c.lineWidth = 2; c.stroke();
    c.beginPath(); c.moveTo(14, -5); c.lineTo(58, -6); c.strokeStyle = accent; c.lineWidth = 2.6; c.stroke();
  } else {
    // 가열된 소방 도끼
    fillRoundRect(c, -6, -5, 16, 11, 4, '#5c3c24', '#0c1014', 2);
    fillRoundRect(c, -8, -4, 62, 7, 3, '#734b2c', '#1c1109', 1.8);
    // 도끼날
    c.beginPath();
    c.moveTo(40, -2); c.lineTo(58, -22); c.quadraticCurveTo(68, -4, 56, 18); c.lineTo(40, 5); c.closePath();
    c.fillStyle = '#4c5259'; c.fill();
    c.strokeStyle = '#141214'; c.lineWidth = 2; c.stroke();
    // 붉게 달아오른 도끼 엣지
    c.beginPath();
    c.moveTo(57, -21); c.quadraticCurveTo(67, -4, 55, 17);
    c.strokeStyle = '#ff6d3b'; c.lineWidth = 4; c.stroke();
    c.strokeStyle = '#fff0a6'; c.lineWidth = 1.6; c.stroke();
  }
  c.restore();
  c.restore();
}

// 일반 감염체 5종 + 군견 볼트 (idx 0..5)
function drawMob(c, idx, attackPose) {
  c.save();
  if (attackPose) { c.rotate(0.22); c.translate(5, -4); }

  if (idx === 5) {
    // K-9 군견 "볼트" (저먼 셰퍼드)
    const leap = attackPose;
    if (leap) c.rotate(-0.25);
    // 꼬리
    c.beginPath(); c.moveTo(-26, -24); c.quadraticCurveTo(-42, -34, -36, -12);
    c.strokeStyle = '#5c4128'; c.lineWidth = 7; c.lineCap = 'round'; c.stroke();
    // 몸통
    fillRoundRect(c, -28, -36, 48, 22, 10, '#a67644', '#26190d', 2.2);
    // 등쪽 검은 털 & 전술 하네스
    fillRoundRect(c, -22, -37, 32, 11, 5, '#2b241e');
    fillRoundRect(c, -10, -37, 16, 23, 4, '#2e3836', '#111615', 1.8);
    // 다리
    fillRoundRect(c, -24, -18, 8, 18, 3, '#8a5f34', '#24170c', 1.8);
    fillRoundRect(c, 10, -18, 8, 18, 3, '#8a5f34', '#24170c', 1.8);
    // 목걸이 LED
    c.fillStyle = '#4ef5c8';
    c.fillRect(11, -35, 6, 15);
    // 머리 + 뾰족한 귀
    c.beginPath(); c.arc(22, -36, 13, 0, Math.PI * 2); c.fillStyle = '#a67644'; c.fill(); c.strokeStyle = '#24170c'; c.lineWidth = 2; c.stroke();
    c.beginPath(); c.moveTo(14, -44); c.lineTo(10, -60); c.lineTo(22, -48); c.closePath(); c.fillStyle = '#2b241e'; c.fill();
    c.beginPath(); c.moveTo(22, -45); c.lineTo(24, -60); c.lineTo(30, -46); c.closePath(); c.fill();
    // 주둥이
    fillRoundRect(c, 26, -37, 13, 9, 4, '#2b241e', '#14100d', 1.5);
    c.fillStyle = '#ffe599'; c.fillRect(24, -40, 3.5, 3.5);
    c.restore();
    return;
  }

  // 좀비 유형별 팔레트
  const styles = [
    { skin: '#7c9678', cloth: '#39403c', eye: '#e3ff73', scale: 1.0 },   // 0: 워커
    { skin: '#8c7e7a', cloth: '#4d2326', eye: '#ff3b30', scale: 1.05 },  // 1: 러너
    { skin: '#679962', cloth: '#25382c', eye: '#b5ff2e', scale: 1.04 },  // 2: 스피터
    { skin: '#7ba352', cloth: '#2d3b22', eye: '#d9ff47', scale: 1.15 },  // 3: 블로터
    { skin: '#68736a', cloth: '#232c38', eye: '#ff903b', scale: 1.32 },  // 4: 브루트
  ][idx];

  c.scale(styles.scale, styles.scale);

  // 다리
  fillRoundRect(c, -13, -30, 10, 29, 4, '#1c2024', '#090b0d', 2);
  fillRoundRect(c, 3, -30, 10, 29, 4, '#1c2024', '#090b0d', 2);

  // 몸통
  if (idx === 3) {
    // 블로터: 부풀어 오른 독성 복부
    c.beginPath(); c.ellipse(0, -52, 26, 28, 0, 0, Math.PI * 2);
    c.fillStyle = '#629136'; c.fill(); c.strokeStyle = '#18240c'; c.lineWidth = 2.4; c.stroke();
    c.fillStyle = '#c8ff47';
    c.beginPath(); c.arc(-8, -56, 7, 0, Math.PI * 2); c.arc(9, -46, 8, 0, Math.PI * 2); c.arc(4, -63, 5, 0, Math.PI * 2); c.fill();
  } else {
    const bw = idx === 4 ? 44 : 32;
    fillRoundRect(c, -bw / 2, -74, bw, 46, 8, styles.cloth, '#0b0d0f', 2.2);
    if (idx === 4) {
      // 브루트: 방폭 진압 갑옷
      fillRoundRect(c, -24, -76, 48, 20, 6, '#364554', '#0c1117', 2);
      c.fillStyle = '#ff903b'; c.fillRect(-16, -70, 32, 4);
    }
    if (idx === 2) {
      // 스피터: 산성 독낭
      c.fillStyle = '#b2ff2e';
      c.beginPath(); c.arc(-14, -70, 8, 0, Math.PI * 2); c.arc(14, -68, 7, 0, Math.PI * 2); c.fill();
    }
  }

  // 앞으로 뻗은 좀비 팔
  const armY = attackPose ? -70 : -62;
  fillRoundRect(c, 6, armY, 28, 9, 4, styles.skin, '#121712', 1.8);
  if (idx === 4) {
    // 브루트 철근 곤봉
    fillRoundRect(c, 28, armY - 26, 9, 42, 3, '#6e767d', '#14171a', 2);
  }

  // 머리
  c.beginPath();
  c.arc(4, -88, idx === 4 ? 17 : 14, 0, Math.PI * 2);
  c.fillStyle = styles.skin;
  c.fill();
  c.strokeStyle = '#111412';
  c.lineWidth = 2.2;
  c.stroke();

  if (idx === 4) {
    // 깨진 진압 헬멧
    c.beginPath(); c.arc(4, -91, 18, Math.PI, Math.PI * 2); c.fillStyle = '#25313d'; c.fill(); c.stroke();
  }

  // 발광 감염 눈
  c.fillStyle = styles.eye;
  c.fillRect(8, -91, 5, 4);
  c.restore();
}

// 정예 변이체 3종 & 우두머리 3종 그리기
function drawBossOrElite(c, idx, isBoss) {
  const area = idx % 3;
  const alt = idx >= 3;
  const s = isBoss ? 1.48 : 1.18;
  c.save();
  c.scale(s, s);
  if (alt) { c.rotate(0.18); c.translate(6, -5); }

  const pal = [
    { body: '#3b2b24', armor: '#d97236', glow: '#ff9642', skin: '#6e786a' }, // 0: 불도저 타이런트 / 방폭 진압대
    { body: '#1f3647', armor: '#68dcff', glow: '#a8f0ff', skin: '#7ba6ba' }, // 1: 서리 숙주 퀸 / 냉동 추적자
    { body: '#36141e', armor: '#ff2e4c', glow: '#ff6b7d', skin: '#54353d' }, // 2: 에이펙스 네메시스 / 변이 까마귀
  ][area];

  // 다리
  fillRoundRect(c, -22, -34, 16, 33, 5, '#14171c', '#060709', 2.2);
  fillRoundRect(c, 6, -34, 16, 33, 5, '#14171c', '#060709', 2.2);

  // 등쪽 변이체 돌기 / 촉수 / 얼음 결정
  if (area === 2) {
    for (let k = -2; k <= 2; k++) {
      c.beginPath();
      c.moveTo(0, -68);
      c.quadraticCurveTo(k * 26, -110, k * 34 + (alt ? 10 : 0), -72 - Math.abs(k) * 10);
      c.strokeStyle = pal.armor; c.lineWidth = 6; c.lineCap = 'round'; c.stroke();
    }
  } else if (area === 1) {
    c.fillStyle = pal.armor;
    c.beginPath(); c.moveTo(-26, -72); c.lineTo(-42, -104); c.lineTo(-14, -84); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(26, -72); c.lineTo(42, -104); c.lineTo(14, -84); c.closePath(); c.fill();
  }

  // 거대 몸통
  fillRoundRect(c, -30, -90, 60, 60, 12, pal.body, '#0a0b0e', 2.6);
  fillRoundRect(c, -24, -84, 48, 26, 7, pal.armor, '#0f1014', 2);

  // 코어 발광
  c.beginPath(); c.arc(0, -64, 10, 0, Math.PI * 2);
  c.fillStyle = pal.glow; c.fill();

  // 팔 & 무기
  fillRoundRect(c, 18, alt ? -84 : -72, 34, 14, 6, pal.skin, '#0d0e12', 2.2);
  if (area === 0 && isBoss) {
    // 불도저 타이런트의 거대 콘크리트 철근 덩어리
    fillRoundRect(c, 42, -104, 18, 60, 4, '#5c636b', '#12151a', 2.2);
  }

  // 머리
  c.beginPath(); c.arc(2, -104, 19, 0, Math.PI * 2);
  c.fillStyle = pal.skin; c.fill(); c.strokeStyle = '#0c0d10'; c.lineWidth = 2.4; c.stroke();
  c.fillStyle = pal.glow;
  c.fillRect(6, -108, 9, 5);
  c.restore();
}

export function buildMaps() {
  const maps = {};
  for (let i = 0; i < 16; i++) maps['map-' + i] = buildMap(i);
  return maps;
}
