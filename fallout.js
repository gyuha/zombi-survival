// 홈 화면 낙진·불티·빗줄기 대기 효과
export function makeFallout(canvas) {
  const ctx = canvas.getContext('2d', { alpha: true });
  let w = 0, h = 0, scale = 1, parts = [], last = 0;

  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h) return;
    scale = Math.min(window.devicePixelRatio || 1, 1.35);
    canvas.width = w * scale;
    canvas.height = h * scale;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    parts = Array.from({ length: Math.round(28 + w / 24) }, (_, i) => ({
      x: Math.random() * w * 1.25,
      y: Math.random() * h,
      r: Math.random(),
      angle: Math.random() * 6.28,
      v: Math.random() * 1.25 + 0.45,
      ash: i % 4 === 0
    }));
  }

  function frame(t, still) {
    if (canvas.clientWidth !== w || canvas.clientHeight !== h) resize();
    if (!w || !h || t - last < 32) return;
    const dt = Math.min(0.075, (t - last) * 0.001);
    last = t;
    ctx.clearRect(0, 0, w, h);
    if (still) return;

    for (let p of parts) {
      const s = p.ash ? 0.9 : 1.5;
      p.x -= (18 + 9 * Math.sin(p.angle) + 11 * p.v) * dt * s;
      p.y += dt * (p.ash ? 20 * p.v + 5 * Math.sin(p.angle * 2) : -24 * p.v);
      p.angle += dt * (p.r + 0.4);

      if (p.y > h + 12 || p.y < -20 || p.x < -20) {
        p.x = Math.random() * w * 1.35;
        p.y = p.ash ? -10 : h + 6;
      }

      const alpha = (p.x < w * 0.42 && p.y > h * 0.12 && p.y < h * 0.84) ? 0.25 : 0.86;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.globalAlpha = alpha * (0.5 + 0.42 * Math.sin(p.angle * 3));
      if (p.ash) {
        // 흩날리는 잿더미 조각
        ctx.rotate(p.angle * 1.6);
        ctx.fillStyle = p.r > 0.5 ? '#8f989e' : '#52595e';
        const sz = 2.2 + p.r * 3.8;
        ctx.fillRect(-sz * 0.5, -sz * 0.3, sz, sz * 0.55);
      } else {
        // 솟아오르는 붉은·주황 불티
        ctx.rotate(0.65);
        ctx.fillStyle = p.r > 0.68 ? '#ffd382' : p.r > 0.25 ? '#ff5938' : '#4ef5c8';
        ctx.shadowColor = p.r <= 0.25 ? '#00d9a3' : '#ff3d14';
        ctx.shadowBlur = 5;
        ctx.fillRect(0, 0, 0.8 + p.r * 1.7, 1.8 + p.r * 4.2);
      }
      ctx.restore();
    }
  }

  return frame;
}
