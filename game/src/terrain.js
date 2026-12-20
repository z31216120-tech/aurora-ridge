// Aurora Ridge — world geometry and scenery rendering.
// Analytic heightfield (no assets): a winding valley flanked by ridges,
// a lake in the low ground, snow above the snowline, and a flattened
// runway bench at the end of the course. Everything is drawn with a
// painter's-algorithm mesh projected through a pinhole camera, with
// slope shading, distance fog and sun-glitter water faked per quad.

export const WATER_Y = 26;
export const RUNWAY = { x: 0, z: -4600, len: 900, wid: 46, elev: 42 };

export function valleyCenter(z) {
  return 300 * Math.sin(z * 0.00042) + 120 * Math.sin(z * 0.0011 + 1.7);
}

function ridgeNoise(x, z) {
  let n = 0;
  n += Math.sin(x * 0.0016 + z * 0.0011) * 0.55;
  n += Math.sin(x * 0.0042 - z * 0.0027 + 2.1) * 0.28;
  n += Math.sin((x + z) * 0.009 + 4.0) * 0.12;
  n += Math.sin(x * 0.021 - z * 0.013) * 0.05;
  return n;
}

export function heightAt(x, z) {
  const vc = valleyCenter(z);
  const d = Math.abs(x - vc);
  const wall = Math.pow(Math.min(d / 1400, 1.6), 2.1) * 330;
  const peaks = Math.max(0, ridgeNoise(x, z)) * (90 + Math.min(d, 1400) * 0.2);
  const floor = 50 + ridgeNoise(x * 1.7, z * 1.7) * 15 - Math.max(0, 1 - d / 420) * 30;
  let h = floor + wall + peaks;
  const far = Math.hypot(x, z + 2200);
  if (far > 5200) h += (far - 5200) * 0.11 * (0.7 + 0.3 * Math.sin(Math.atan2(z + 2200, x) * 7));
  const rdx = Math.abs(x - RUNWAY.x), rdz = Math.abs(z - RUNWAY.z);
  const bench = Math.max(rdx / 190, rdz / (RUNWAY.len / 2 + 260));
  if (bench < 1) {
    const t = bench * bench * (3 - 2 * bench);
    h = RUNWAY.elev * (1 - t) + h * t;
  }
  // Approach corridor: a gentle glide-slope valley into the threshold.
  if (z > RUNWAY.z + RUNWAY.len / 2 && z < RUNWAY.z + RUNWAY.len / 2 + 1150 && Math.abs(x - RUNWAY.x) < 300) {
    const along = (z - (RUNWAY.z + RUNWAY.len / 2)) / 1150;
    const lat = Math.abs(x - RUNWAY.x) / 300;
    const t = Math.min(1, along * 1.15) * (lat * lat * (3 - 2 * lat));
    const glide = RUNWAY.elev + along * 150;
    h = glide * (1 - t) + h * t;
  }
  const sd = Math.hypot(x, z - 500);
  if (sd < 700) { const t = sd / 700; h = 60 * (1 - t * t) + h * t * t; }
  return h;
}

// ---------- camera ----------
export function makeCamera(x, y, z, yaw, pitch, roll, W, H) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const f = [sy * cp, sp, -cy * cp];
  const r = [cy, 0, sy];
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]; // up = right x forward
  const cr = Math.cos(roll), sr = Math.sin(roll);
  const r2 = [r[0] * cr + u[0] * sr, r[1] * cr + u[1] * sr, r[2] * cr + u[2] * sr];
  const u2 = [u[0] * cr - r[0] * sr, u[1] * cr - r[1] * sr, u[2] * cr - r[2] * sr];
  const focal = H * 1.05;
  return {
    x, y, z, yaw, pitch, roll, f, r: r2, u: u2, focal, W, H,
    project(px, py, pz) {
      const dx = px - x, dy = py - y, dz = pz - z;
      const cz = dx * f[0] + dy * f[1] + dz * f[2];
      if (cz < 2) return null;
      const cx = dx * r2[0] + dy * r2[1] + dz * r2[2];
      const cyy = dx * u2[0] + dy * u2[1] + dz * u2[2];
      return { x: W / 2 + (cx / cz) * focal, y: H / 2 - (cyy / cz) * focal, z: cz, s: focal / cz };
    },
  };
}

// ---------- colour helpers ----------
export function lerp(a, b, t) { return a + (b - a) * t; }
export function mixc(c1, c2, t) {
  return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
}
export function css(c, a = 1) {
  return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
}
function hash(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// ---------- sky ----------
export function drawSky(ctx, W, H, env, cam, time) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, css(env.skyTop));
  g.addColorStop(0.42, css(env.skyMid));
  g.addColorStop(0.68, css(env.horizon));
  g.addColorStop(1, css(env.horizon));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  if (env.stars > 0.02) {
    for (let i = 0; i < 190; i++) {
      const a = hash(i, 7) * Math.PI * 2;
      let rel = a - cam.yaw;
      rel = Math.atan2(Math.sin(rel), Math.cos(rel));
      if (Math.abs(rel) > 1.15) continue;
      const sx = W / 2 + Math.tan(rel) * cam.focal;
      const sy = H * (0.02 + hash(i, 13) * 0.5) + cam.pitch * cam.focal * 0.9;
      if (sy < -4 || sy > H * 0.72) continue;
      const tw = 0.55 + 0.45 * Math.sin(time * (1 + hash(i, 3) * 2) + i);
      ctx.fillStyle = `rgba(255,250,240,${(env.stars * tw * (1 - sy / H)).toFixed(3)})`;
      const r = hash(i, 5) < 0.12 ? 1.9 : 1.1;
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, 7); ctx.fill();
    }
  }

  if (env.aurora > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let band = 0; band < 3; band++) {
      const baseY = H * (0.06 + band * 0.062);
      const grad = ctx.createLinearGradient(0, baseY - 30, 0, baseY + 150);
      const hue = band === 1 ? '120,255,190' : '70,240,170';
      grad.addColorStop(0, `rgba(${hue},${0.09 * env.aurora})`);
      grad.addColorStop(0.55, `rgba(${hue},${0.08 * env.aurora})`);
      grad.addColorStop(1, `rgba(${hue},0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      for (let x = -40; x <= W + 40; x += 32) {
        const y = baseY + Math.sin(x * 0.004 + time * 0.35 + band * 1.9) * 34
          + Math.sin(x * 0.011 - time * 0.22) * 14;
        if (x === -40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      for (let x = W + 40; x >= -40; x -= 32) {
        const y = baseY + 74 + Math.sin(x * 0.004 + time * 0.35 + band * 1.9) * 34;
        ctx.lineTo(x, y);
      }
      ctx.closePath(); ctx.fill();
      // Vertical rays shimmering under each band.
      for (let x = 0; x <= W; x += 13) {
        const top = baseY + Math.sin(x * 0.004 + time * 0.35 + band * 1.9) * 34
          + Math.sin(x * 0.011 - time * 0.22) * 14;
        const rayA = (0.05 + 0.06 * Math.abs(Math.sin(x * 0.02 + time * 0.8 + band))) * env.aurora;
        const rg = ctx.createLinearGradient(0, top, 0, top + 105);
        rg.addColorStop(0, `rgba(${hue},${rayA})`);
        rg.addColorStop(1, `rgba(${hue},0)`);
        ctx.fillStyle = rg;
        ctx.fillRect(x, top, 7, 105);
      }
    }
    ctx.restore();
  }

  const sun = sunScreenPos(env, cam, W, H);
  if (sun) {
    const glow = ctx.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, sun.r * 9);
    glow.addColorStop(0, css(env.sunColor, 0.85));
    glow.addColorStop(0.18, css(env.sunColor, 0.38));
    glow.addColorStop(1, css(env.sunColor, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(sun.x - sun.r * 9, sun.y - sun.r * 9, sun.r * 18, sun.r * 18);
    const disc = ctx.createRadialGradient(sun.x - sun.r * 0.3, sun.y - sun.r * 0.3, 1, sun.x, sun.y, sun.r);
    disc.addColorStop(0, css(mixc(env.sunColor, [255, 255, 255], 0.75)));
    disc.addColorStop(1, css(env.sunColor));
    ctx.fillStyle = disc;
    ctx.beginPath(); ctx.arc(sun.x, sun.y, sun.r, 0, 7); ctx.fill();
    if (env.flare > 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 1; i <= 4; i++) {
        const t = i * 0.42;
        const fx = lerp(sun.x, W / 2, t), fy = lerp(sun.y, H / 2, t);
        ctx.fillStyle = css(env.sunColor, 0.05 * env.flare);
        ctx.beginPath(); ctx.arc(fx, fy, 14 + i * 17, 0, 7); ctx.fill();
      }
      ctx.restore();
    }
  }
  return sun;
}

export function sunScreenPos(env, cam, W, H) {
  const d = 9000;
  const px = cam.x + Math.sin(env.sunAz) * Math.cos(env.sunEl) * d;
  const py = cam.y + Math.sin(env.sunEl) * d;
  const pz = cam.z - Math.cos(env.sunAz) * Math.cos(env.sunEl) * d;
  const p = cam.project(px, py, pz);
  if (!p || p.x < -W * 0.6 || p.x > W * 1.6 || p.y < -H * 0.6 || p.y > H * 1.2) return null;
  return { x: p.x, y: p.y, r: env.sunR };
}

// ---------- terrain mesh ----------
function quadColor(h, slope, x, z, env, time) {
  if (h < WATER_Y + 1.5) {
    const glit = Math.pow(hash(Math.round(x / 26), Math.round(z / 26) + Math.floor(time * 2.2)), 6);
    return mixc(env.waterDeep, env.waterLite, 0.16 + glit * 0.6);
  }
  const snowT = Math.min(1, Math.max(0, (h - env.snowLine) / 130));
  let c;
  if (h < WATER_Y + 9) c = env.shore;
  else if (h < 150) c = mixc(env.lowland, env.midland, (h - 40) / 110);
  else if (h < 340) c = mixc(env.midland, env.rock, (h - 150) / 190);
  else c = env.rock;
  c = mixc(c, env.rock, Math.min(1, Math.max(0, (slope - 0.55) * 1.6)));
  c = mixc(c, env.snow, snowT * (slope < 1.15 ? 1 : 0.35));
  return c;
}

export function drawTerrain(ctx, W, H, env, cam, time) {
  const COLS = 58, ROWS = 42;
  const rightX = Math.cos(cam.yaw), rightZ = Math.sin(cam.yaw);
  const fwdX = Math.sin(cam.yaw), fwdZ = -Math.cos(cam.yaw);
  const depths = [];
  for (let j = 0; j <= ROWS; j++) depths.push(26 * Math.pow(1.145, j));
  const verts = [];
  for (let j = 0; j <= ROWS; j++) {
    const row = [];
    const d = depths[j];
    const spread = d * 1.55 + 60;
    for (let i = 0; i <= COLS; i++) {
      const lat = (i / COLS - 0.5) * 2 * spread;
      const wx = cam.x + fwdX * d + rightX * lat;
      const wz = cam.z + fwdZ * d + rightZ * lat;
      let wy = heightAt(wx, wz);
      const isWater = wy < WATER_Y;
      if (isWater) wy = WATER_Y;
      const p = cam.project(wx, wy, wz);
      row.push({ p, wx, wy, wz, water: isWater });
    }
    verts.push(row);
  }
  const sunDir = [Math.sin(env.sunAz) * Math.cos(env.sunEl), Math.sin(env.sunEl), -Math.cos(env.sunAz) * Math.cos(env.sunEl)];
  for (let j = ROWS - 1; j >= 0; j--) {
    const fogT = Math.min(1, Math.pow(depths[j] / env.fogDist, 1.35));
    for (let i = 0; i < COLS; i++) {
      const a = verts[j][i], b = verts[j][i + 1], c = verts[j + 1][i + 1], d2 = verts[j + 1][i];
      if (!a.p || !b.p || !c.p || !d2.p) continue;
      if (a.p.y < -80 && b.p.y < -80 && c.p.y < -80 && d2.p.y < -80) continue;
      const hAvg = (a.wy + b.wy + c.wy + d2.wy) / 4;
      const ux = c.wx - a.wx, uy = c.wy - a.wy, uz = c.wz - a.wz;
      const vx = d2.wx - b.wx, vy = d2.wy - b.wy, vz = d2.wz - b.wz;
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;
      if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const slope = 1 - ny;
      let col = quadColor(hAvg, slope * 2.2, a.wx, a.wz, env, time);
      const lit = 0.52 + 0.62 * Math.max(0, nx * sunDir[0] + ny * sunDir[1] + nz * sunDir[2]);
      col = [col[0] * lit * env.ambient, col[1] * lit * env.ambient, col[2] * lit * env.ambient];
      col = mixc(col, env.fog, fogT);
      ctx.fillStyle = css(col);
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y);
      ctx.lineTo(c.p.x, c.p.y); ctx.lineTo(d2.p.x, d2.p.y);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = css(col); ctx.lineWidth = 1.1; ctx.stroke();
    }
  }
}

// ---------- clouds ----------
const CLOUDS = [];
for (let i = 0; i < 46; i++) {
  CLOUDS.push({
    x: (hash(i, 21) - 0.5) * 9000,
    y: 520 + hash(i, 22) * 420,
    z: 600 - hash(i, 23) * 7600,
    r: 190 + hash(i, 24) * 330,
    seed: i * 3.7,
  });
}

export function drawClouds(ctx, env, cam, time, behind) {
  const items = [];
  for (const cl of CLOUDS) {
    const p = cam.project(cl.x + Math.sin(time * 0.01 + cl.seed) * 30, cl.y, cl.z);
    if (!p) continue;
    const isBehind = p.z > 2600;
    if (behind !== isBehind) continue;
    if (p.z < 380) continue;
    if (p.x < -500 || p.x > cam.W + 500 || p.y < -320 || p.y > cam.H + 200) continue;
    items.push({ cl, p });
  }
  items.sort((a, b) => b.p.z - a.p.z);
  for (const { cl, p } of items) {
    const R = Math.min(260, cl.r * p.s);
    if (R < 4) continue;
    const fogT = Math.min(0.85, p.z / env.fogDist);
    const base = mixc(env.cloud, env.fog, fogT * 0.8);
    const shade = mixc(env.cloudShade, env.fog, fogT * 0.8);
    const alpha = 0.3 * (1 - fogT * 0.55) * env.cloudAlpha;
    for (let k = 0; k < 7; k++) {
      const ox = (hash(cl.seed, k) - 0.5) * R * 1.7;
      const oy = (hash(cl.seed, k + 9) - 0.5) * R * 0.42;
      const rr = R * (0.34 + hash(cl.seed, k + 20) * 0.4);
      const g = ctx.createRadialGradient(p.x + ox, p.y + oy - rr * 0.35, rr * 0.1, p.x + ox, p.y + oy, rr);
      g.addColorStop(0, css(base, alpha));
      g.addColorStop(0.7, css(mixc(base, shade, 0.55), alpha * 0.75));
      g.addColorStop(1, css(shade, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(p.x + ox, p.y + oy, rr * 1.35, rr * 0.72, 0, 0, 7);
      ctx.fill();
    }
  }
}

// ---------- runway ----------
export function drawRunway(ctx, env, cam, time) {
  const { x, z, len, wid, elev } = RUNWAY;
  const corners = [
    [x - wid / 2, z - len / 2], [x + wid / 2, z - len / 2],
    [x + wid / 2, z + len / 2], [x - wid / 2, z + len / 2],
  ].map(([px, pz]) => cam.project(px, elev + 0.6, pz));
  if (corners.some((p) => !p)) return;
  const dist = corners[2].z;
  if (dist > 5200) return;
  ctx.fillStyle = css(mixc([78, 84, 100], env.fog, Math.min(0.7, dist / env.fogDist)));
  ctx.beginPath();
  corners.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath(); ctx.fill();
  // Edge stripes.
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  for (const side of [-1, 1]) {
    const e0 = cam.project(x + side * (wid / 2 - 1.6), elev + 0.8, z + len / 2);
    const e1 = cam.project(x + side * (wid / 2 - 1.6), elev + 0.8, z - len / 2);
    if (e0 && e1) {
      ctx.lineWidth = Math.max(1, 1.8 * e0.s);
      ctx.beginPath(); ctx.moveTo(e0.x, e0.y); ctx.lineTo(e1.x, e1.y); ctx.stroke();
    }
  }
  // Green threshold bar.
  for (let i = -4; i <= 4; i++) {
    const p = cam.project(x + i * 5.2, elev + 1.4, z + len / 2);
    if (!p || p.z < 70) continue;
    const r = Math.min(6, Math.max(1.2, 2.4 * p.s));
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4.5);
    g.addColorStop(0, 'rgba(90,255,160,0.9)');
    g.addColorStop(1, 'rgba(90,255,160,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 4.5, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 14; i++) {
    const z0 = z + len / 2 - 40 - i * 62, z1 = z0 - 34;
    const p0 = cam.project(x, elev + 0.8, z0), p1 = cam.project(x, elev + 0.8, z1);
    if (!p0 || !p1) continue;
    ctx.lineWidth = Math.max(1, 2.6 * p0.s);
    ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
  }
  for (let i = -3; i <= 3; i++) {
    if (!i) continue;
    const p0 = cam.project(x + i * 5.4, elev + 0.8, z + len / 2 - 16);
    const p1 = cam.project(x + i * 5.4, elev + 0.8, z + len / 2 - 58);
    if (!p0 || !p1) continue;
    ctx.lineWidth = Math.max(1, 3 * p0.s);
    ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
  }
  const glow = 0.35 + env.night * 0.65;
  for (let i = 0; i <= 16; i++) {
    const lz = z + len / 2 - i * (len / 16);
    for (const side of [-1, 1]) {
      const p = cam.project(x + side * (wid / 2 + 4), elev + 1.6, lz);
      if (!p || p.z < 70) continue;
      const r = Math.min(7, Math.max(1.1, 2.2 * p.s));
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 5);
      g.addColorStop(0, `rgba(255,214,140,${0.8 * glow})`);
      g.addColorStop(1, 'rgba(255,214,140,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 5, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffe9bb';
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.55, 0, 7); ctx.fill();
    }
  }
  for (let i = 0; i < 7; i++) {
    const p = cam.project(x, elev + 2, z + len / 2 + 60 + i * 62);
    if (!p || p.z < 90) continue;
    const on = ((time * 2.2 - i * 0.14) % 1 + 1) % 1 < 0.16;
    const r = Math.min(4.6, Math.max(1.2, 2.6 * p.s)) * (on ? 1.9 : 1);
    ctx.fillStyle = on ? 'rgba(255,255,255,0.95)' : `rgba(255,220,160,${0.5 * glow})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
  }
}
