// Aurora Ridge — flight instruments and overlay UI.
// Glassmorphism panels, a heading tape, speed/altitude tapes, an
// attitude ball, a heading-up radar, objective marker and popups.

export const FONT = 'system-ui, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

export function panel(ctx, x, y, w, h, r = 14, alpha = 0.52) {
  ctx.save();
  ctx.fillStyle = `rgba(10,16,28,${alpha})`;
  ctx.strokeStyle = 'rgba(170,210,255,0.34)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

export function text(ctx, str, x, y, size, color = '#eef5ff', weight = 600, align = 'left') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

const CARDINALS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export function drawHeadingTape(ctx, W, headingDeg) {
  const w = 470, x = W / 2 - w / 2, y = 16, h = 52;
  panel(ctx, x, y, w, h, 14, 0.5);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 4, y + 4, w - 8, h - 8, 11); ctx.clip();
  const pxPerDeg = 4.4;
  for (let d = -70; d <= 70; d += 5) {
    const deg = ((Math.round(headingDeg / 5) * 5 + d) % 360 + 360) % 360;
    const off = ((deg - headingDeg + 540) % 360) - 180;
    const sx = W / 2 + off * pxPerDeg;
    if (sx < x + 14 || sx > x + w - 14) continue;
    const major = deg % 45 === 0, mid = deg % 15 === 0;
    ctx.strokeStyle = major ? '#ffd166' : 'rgba(220,238,255,0.75)';
    ctx.lineWidth = major ? 2.4 : 1.4;
    ctx.beginPath();
    ctx.moveTo(sx, y + h - 8);
    ctx.lineTo(sx, y + h - (major ? 22 : mid ? 17 : 12));
    ctx.stroke();
    if (major) text(ctx, CARDINALS[deg / 45], sx, y + 26, 19, '#ffd166', 800, 'center');
    else if (mid) text(ctx, String(deg).padStart(3, '0'), sx, y + 24, 14, '#cfe4ff', 600, 'center');
  }
  ctx.restore();
  // Lubber marker.
  ctx.fillStyle = '#ff8a3d';
  ctx.beginPath();
  ctx.moveTo(W / 2 - 9, y + 3); ctx.lineTo(W / 2 + 9, y + 3); ctx.lineTo(W / 2, y + 16);
  ctx.closePath(); ctx.fill();
  text(ctx, `HDG ${String(Math.round(headingDeg) % 360).padStart(3, '0')}°`, W / 2, y + h + 24, 16, '#eef5ff', 700, 'center');
}

function tape(ctx, x, y, value, step, label, fmt) {
  const w = 104, h = 118;
  panel(ctx, x, y, w, h, 14, 0.5);
  text(ctx, label, x + w / 2, y + 24, 13, '#9fd0ff', 700, 'center');
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 4, y + 30, w - 8, h - 36, 10); ctx.clip();
  const pxPerUnit = 34 / step;
  const base = Math.round(value / step) * step;
  for (let i = -3; i <= 3; i++) {
    const v = base + i * step;
    if (v < 0) continue;
    const sy = y + h / 2 + 8 - (v - value) * pxPerUnit;
    const major = i === 0;
    ctx.strokeStyle = 'rgba(220,238,255,0.7)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x + 10, sy); ctx.lineTo(x + 24, sy);
    ctx.moveTo(x + w - 24, sy); ctx.lineTo(x + w - 10, sy);
    ctx.stroke();
    text(ctx, fmt(v), x + w / 2, sy + 6, major ? 21 : 15, major ? '#ffffff' : 'rgba(207,228,255,0.8)', major ? 800 : 600, 'center');
  }
  ctx.restore();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(x + w / 2 - 8, y + h - 6); ctx.lineTo(x + w / 2 + 8, y + h - 6); ctx.lineTo(x + w / 2, y + h - 17);
  ctx.closePath(); ctx.fill();
}

export function drawTapes(ctx, W, H, speedKt, altFt) {
  tape(ctx, 22, H / 2 - 92, speedKt, 20, 'SPEED kt', (v) => String(Math.round(v)));
  tape(ctx, W - 126, H / 2 - 92, altFt, 100, 'ALT ft', (v) => String(Math.round(v)));
}

export function drawAttitude(ctx, x, y, r, roll, pitch) {
  panel(ctx, x - r - 14, y - r - 14, (r + 14) * 2, (r + 14) * 2 + 24, 16, 0.5);
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(-roll);
  const pitchPx = pitch * r * 1.5;
  const sky = ctx.createLinearGradient(0, -r, 0, r);
  sky.addColorStop(0, '#2e7fd6'); sky.addColorStop(0.5, '#7ec3f2');
  sky.addColorStop(0.5, '#a9744a'); sky.addColorStop(1, '#6e4526');
  ctx.fillStyle = sky;
  ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 3.2);
  // Pitch ladder.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.6;
  for (const deg of [-20, -10, 10, 20]) {
    const ly = pitchPx - deg * r * 0.026;
    const w = deg % 20 === 0 ? r * 0.52 : r * 0.34;
    ctx.beginPath(); ctx.moveTo(-w, ly); ctx.lineTo(-w * 0.35, ly); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(w * 0.35, ly); ctx.lineTo(w, ly); ctx.stroke();
  }
  ctx.restore();
  // Fixed aircraft symbol + bezel ticks.
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.62, y); ctx.lineTo(x - r * 0.2, y); ctx.lineTo(x - r * 0.2, y + 7);
  ctx.moveTo(x + r * 0.62, y); ctx.lineTo(x + r * 0.2, y); ctx.lineTo(x + r * 0.2, y + 7);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(x, y, 3.4, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(190,220,255,0.5)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
  for (const a of [-60, -30, 0, 30, 60]) {
    const rad = (a - 90) * Math.PI / 180;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(rad) * (r - 2), y + Math.sin(rad) * (r - 2));
    ctx.lineTo(x + Math.cos(rad) * (r - (a === 0 ? 13 : 9)), y + Math.sin(rad) * (r - (a === 0 ? 13 : 9)));
    ctx.stroke();
  }
  text(ctx, 'ATTITUDE', x, y + r + 30, 12.5, '#9fd0ff', 700, 'center');
}

export function drawRadar(ctx, x, y, r, plane, rings, nextIdx, runway, time) {
  panel(ctx, x - r - 14, y - r - 14, (r + 14) * 2, (r + 14) * 2 + 24, 16, 0.5);
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip();
  ctx.fillStyle = 'rgba(6,26,22,0.88)';
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.strokeStyle = 'rgba(90,255,190,0.28)'; ctx.lineWidth = 1;
  for (const rr of [r * 0.36, r * 0.68, r * 0.98]) {
    ctx.beginPath(); ctx.arc(x, y, rr, 0, 7); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r); ctx.stroke();
  // Sweep.
  const sa = time * 1.5;
  const sweep = ctx.createConicGradient ? ctx.createConicGradient(sa, x, y) : null;
  if (sweep) {
    sweep.addColorStop(0, 'rgba(90,255,190,0.30)');
    sweep.addColorStop(0.14, 'rgba(90,255,190,0)');
    sweep.addColorStop(1, 'rgba(90,255,190,0)');
    ctx.fillStyle = sweep;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  const range = 2600;
  const plot = (wx, wz) => {
    // Heading-up: rotate world offset by -heading.
    const dx = wx - plane.x, dz = wz - plane.z;
    const c = Math.cos(-plane.heading), s = Math.sin(-plane.heading);
    const rx = dx * c - dz * s, rz = dx * s + dz * c;
    const px = x + (rx / range) * r, py = y + (rz / range) * r;
    const d = Math.hypot(px - x, py - y);
    if (d > r - 5) {
      const k = (r - 5) / d;
      return { x: x + (px - x) * k, y: y + (py - y) * k, edge: true };
    }
    return { x: px, y: py, edge: false };
  };
  rings.forEach((ring, i) => {
    if (ring.done) return;
    const p = plot(ring.x, ring.z);
    ctx.fillStyle = i === nextIdx ? '#ffd166' : 'rgba(110,210,255,0.85)';
    ctx.beginPath(); ctx.arc(p.x, p.y, i === nextIdx ? 4.6 : 3.2, 0, 7); ctx.fill();
    if (i === nextIdx) {
      ctx.strokeStyle = 'rgba(255,209,102,0.8)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(p.x, p.y, 7.5 + Math.sin(time * 5) * 1.6, 0, 7); ctx.stroke();
    }
  });
  const rp = plot(runway.x, runway.z + runway.len / 2);
  ctx.fillStyle = '#7dffb0';
  ctx.fillRect(rp.x - 2.4, rp.y - 6, 4.8, 12);
  // Own ship.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(x, y - 8); ctx.lineTo(x + 5.5, y + 6); ctx.lineTo(x, y + 3); ctx.lineTo(x - 5.5, y + 6);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(140,255,205,0.45)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
  text(ctx, 'RADAR', x, y + r + 30, 12.5, '#8fffc9', 700, 'center');
}

function bar(ctx, x, y, w, label, frac, color, valueText) {
  text(ctx, label, x, y, 13, '#cfe4ff', 700);
  text(ctx, valueText, x + w, y, 13, '#ffffff', 700, 'right');
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(x, y + 6, w, 10, 5); ctx.fill();
  const fw = Math.max(0, Math.min(1, frac)) * w;
  if (fw > 2) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.roundRect(x, y + 6, fw, 10, 5); ctx.fill();
  }
}

export function drawGauges(ctx, W, H, st) {
  const w = 252, x = W - w - 22, y = H - 176;
  panel(ctx, x - 14, y - 14, w + 28, 158, 16, 0.52);
  bar(ctx, x, y + 12, w, 'THROTTLE', st.throttle, '#ffb35c', `${Math.round(st.throttle * 100)}%`);
  bar(ctx, x, y + 56, w, 'FUEL', st.fuel, st.fuel < 0.22 ? '#ff5c5c' : '#4fc3ff', `${Math.round(st.fuel * 100)}%`);
  bar(ctx, x, y + 100, w, 'HULL', st.hull, st.hull < 0.35 ? '#ff5c5c' : '#5ce88a', `${Math.round(st.hull * 100)}%`);
  const gearTxt = st.gear > 0.95 ? 'GEAR DOWN' : st.gear < 0.05 ? 'GEAR UP' : 'GEAR…';
  text(ctx, gearTxt, x, y + 138, 13, st.gear > 0.95 ? '#7dffb0' : '#9fb6cc', 700);
  text(ctx, `VS ${st.vs >= 0 ? '+' : ''}${Math.round(st.vs)} ft/min`, x + w, y + 138, 13, '#cfe4ff', 700, 'right');
}

export function drawMissionCard(ctx, mission, ringsDone, ringsTotal, score, combo, comboT, timeLeft) {
  const x = 22, y = 16, w = 356, h = 104;
  panel(ctx, x, y, w, h, 16, 0.52);
  text(ctx, mission.tag, x + 18, y + 32, 17.5, '#ffd166', 800);
  text(ctx, mission.objective, x + 18, y + 58, 14.5, '#eef5ff', 600);
  text(ctx, `Rings ${ringsDone}/${ringsTotal}`, x + 18, y + 86, 15, '#cfe4ff', 700);
  text(ctx, `Score ${score}`, x + 128, y + 86, 15, '#ffffff', 800);
  const mm = Math.floor(Math.max(0, timeLeft) / 60), ss = Math.floor(Math.max(0, timeLeft) % 60);
  text(ctx, `${mm}:${String(ss).padStart(2, '0')}`, x + w - 18, y + 86, 15, timeLeft < 30 ? '#ff7b7b' : '#cfe4ff', 700, 'right');
  if (combo > 1) {
    const pulse = 1 + Math.sin(performance.now() / 90) * 0.05;
    ctx.save();
    ctx.translate(x + 52, y + h + 42);
    ctx.scale(pulse, pulse);
    text(ctx, `×${combo}`, 0, 8, 34, '#ffd166', 900, 'center');
    text(ctx, 'COMBO', 0, 30, 12, '#ffe9bb', 800, 'center');
    ctx.restore();
    ctx.fillStyle = 'rgba(255,209,102,0.85)';
    ctx.beginPath(); ctx.roundRect(x + 16, y + h + 74, 72 * Math.max(0, comboT), 5, 3); ctx.fill();
  }
}

export function drawWind(ctx, W, wind) {
  // wind: {x, z} m/s world vector; show arrow + knots.
  const kt = Math.hypot(wind.x, wind.z) * 1.94;
  const x = W - 150, y = 16;
  panel(ctx, x, y, 128, 64, 14, 0.5);
  text(ctx, 'WIND', x + 16, y + 24, 12.5, '#9fd0ff', 700);
  text(ctx, `${Math.round(kt)} kt`, x + 16, y + 50, 18, kt > 26 ? '#ffb35c' : '#ffffff', 800);
  const a = Math.atan2(wind.x, -wind.z);
  const cx = x + 96, cy = y + 33;
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(a);
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 13); ctx.lineTo(0, -13); ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.moveTo(-6, -7); ctx.lineTo(6, -7); ctx.lineTo(0, -16); ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawObjectiveMarker(ctx, W, H, p, distM, label, color = '#ffd166') {
  if (!p) return;
  const off = p.x < 60 || p.x > W - 60 || p.y < 90 || p.y > H - 60;
  const mx = Math.max(56, Math.min(W - 56, p.x));
  const my = Math.max(110, Math.min(H - 70, p.y));
  if (off) {
    const a = Math.atan2(p.y - H / 2, p.x - W / 2);
    ctx.save();
    ctx.translate(mx, my); ctx.rotate(a);
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-8, -10); ctx.lineTo(-8, 10); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  text(ctx, `${Math.round(distM)}m`, mx, my - 118, 19, '#ffffff', 800, 'center');
  if (label) text(ctx, label, mx, my - 142, 13, color, 800, 'center');
}

export function drawPopups(ctx, popups) {
  for (const p of popups) {
    const t = p.age / p.life;
    const a = t < 0.15 ? t / 0.15 : 1 - Math.max(0, (t - 0.6) / 0.4);
    const scale = 1 + Math.max(0, 0.35 - t) * 1.1;
    ctx.save();
    ctx.translate(p.x, p.y - t * 56);
    ctx.scale(scale, scale);
    ctx.globalAlpha = Math.max(0, a);
    text(ctx, p.text, 0, 0, p.size || 30, p.color || '#ffd166', 900, 'center');
    if (p.sub) text(ctx, p.sub, 0, 26, 15, '#eef5ff', 700, 'center');
    ctx.restore();
  }
}

export function drawWarning(ctx, W, H, msg, time) {
  if (!msg) return;
  if (Math.floor(time * 2.4) % 2 === 0) return;
  const w = ctx.measureText(msg).width;
  panel(ctx, W / 2 - 190, H * 0.2, 380, 46, 12, 0.62);
  text(ctx, msg, W / 2, H * 0.2 + 31, 21, '#ff6b6b', 900, 'center');
  void w;
}

export function drawVignette(ctx, W, H, strength = 0.32) {
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(4,6,14,${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}
