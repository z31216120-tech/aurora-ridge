// Aurora Ridge — the aircraft, its particle systems, and the course
// furniture (target rings, fuel orbs). The jet is drawn in screen space
// in a rear three-quarter view: swept wings, twin fins, shaded fuselage,
// glass canopy, blinking nav lights and a flickering afterburner flame.

import { css, mixc, lerp } from './terrain.js';

// state: {roll, pitchVis, throttle, gear (0..1), time, night, damage}
export function drawAircraft(ctx, cx, cy, scale, st) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(st.roll * 0.92);
  ctx.scale(scale, scale * (1 - Math.abs(st.pitchVis) * 0.16));
  const t = st.time;

  // Wingtip vortex ribbons trailing toward the camera.
  for (const dir of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      ctx.strokeStyle = `rgba(245,248,255,${0.16 - k * 0.028})`;
      ctx.lineWidth = 3 + k * 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(dir * 168, 44);
      ctx.bezierCurveTo(dir * (186 + k * 3), 96, dir * (196 + k * 5), 150, dir * (214 + k * 7), 224);
      ctx.stroke();
    }
  }
  // Afterburner flame (behind everything).
  const flame = 13 + st.throttle * 58 + Math.sin(t * 47) * 5 * st.throttle;
  const fg = ctx.createLinearGradient(0, 58, 0, 58 + flame);
  fg.addColorStop(0, 'rgba(255,240,200,0.95)');
  fg.addColorStop(0.25, 'rgba(255,170,70,0.8)');
  fg.addColorStop(0.65, 'rgba(255,90,40,0.35)');
  fg.addColorStop(1, 'rgba(255,60,30,0)');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(-11, 56);
  ctx.quadraticCurveTo(0, 58 + flame, 11, 56);
  ctx.quadraticCurveTo(0, 66, -11, 56);
  ctx.fill();
  // Shock diamonds.
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 3; i++) {
    const y = 66 + i * flame * 0.22;
    ctx.beginPath(); ctx.ellipse(0, y, 4.5 - i, 2.6, 0, 0, 7); ctx.fill();
  }

  const wingGrad = (dir) => {
    const g = ctx.createLinearGradient(dir * 20, 0, dir * 168, 0);
    g.addColorStop(0, '#8fa6bd');
    g.addColorStop(0.55, '#5d748e');
    g.addColorStop(1, '#3c4f66');
    return g;
  };

  for (const dir of [-1, 1]) {
    // Main swept wing.
    ctx.fillStyle = wingGrad(dir);
    ctx.beginPath();
    ctx.moveTo(dir * 16, -6);
    ctx.lineTo(dir * 166, 34);
    ctx.lineTo(dir * 172, 46);
    ctx.lineTo(dir * 158, 52);
    ctx.lineTo(dir * 30, 44);
    ctx.lineTo(dir * 14, 26);
    ctx.closePath(); ctx.fill();
    // Wing accent stripe + panel line.
    ctx.fillStyle = 'rgba(255,138,61,0.9)';
    ctx.beginPath();
    ctx.moveTo(dir * 96, 20); ctx.lineTo(dir * 150, 36);
    ctx.lineTo(dir * 152, 43); ctx.lineTo(dir * 98, 28);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(20,30,45,0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(dir * 52, 6); ctx.lineTo(dir * 58, 44); ctx.stroke();
    // Underwing store.
    ctx.fillStyle = '#46586e';
    ctx.beginPath(); ctx.ellipse(dir * 84, 40, 22, 6.5, dir * 0.1, 0, 7); ctx.fill();
    ctx.fillStyle = '#2e3d50';
    ctx.beginPath(); ctx.ellipse(dir * 104, 42, 6, 4.5, 0, 0, 7); ctx.fill();
    // Tailplane.
    ctx.fillStyle = wingGrad(dir);
    ctx.beginPath();
    ctx.moveTo(dir * 12, 44);
    ctx.lineTo(dir * 74, 66);
    ctx.lineTo(dir * 76, 74);
    ctx.lineTo(dir * 16, 66);
    ctx.closePath(); ctx.fill();
    // Twin vertical fin.
    const finG = ctx.createLinearGradient(dir * 26, 0, dir * 52, 0);
    finG.addColorStop(0, '#6d84a0'); finG.addColorStop(1, '#41566f');
    ctx.fillStyle = finG;
    ctx.beginPath();
    ctx.moveTo(dir * 30, 58);
    ctx.lineTo(dir * 44, 6);
    ctx.lineTo(dir * 56, 8);
    ctx.lineTo(dir * 50, 58);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,138,61,0.92)';
    ctx.beginPath();
    ctx.moveTo(dir * 42.5, 16); ctx.lineTo(dir * 55, 17.5);
    ctx.lineTo(dir * 53.5, 27); ctx.lineTo(dir * 40.5, 26);
    ctx.closePath(); ctx.fill();
  }

  // Landing gear (when deployed).
  if (st.gear > 0.03) {
    ctx.strokeStyle = '#cfd8e2'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(dir * 34, 44); ctx.lineTo(dir * 39, 44 + 21 * st.gear); ctx.stroke();
      ctx.fillStyle = '#1c222b';
      ctx.beginPath(); ctx.ellipse(dir * 39, 47 + 21 * st.gear, 4.6, 6.5, 0, 0, 7); ctx.fill();
    }
    ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(0, 6 + 26 * st.gear); ctx.stroke();
    ctx.fillStyle = '#1c222b';
    ctx.beginPath(); ctx.ellipse(0, 10 + 26 * st.gear, 4.6, 7, 0, 0, 7); ctx.fill();
  }

  // Fuselage: layered ellipses for a rounded, lit body.
  const body = ctx.createLinearGradient(-30, 0, 30, 0);
  body.addColorStop(0, '#54687f');
  body.addColorStop(0.32, '#a9bfd4');
  body.addColorStop(0.52, '#d7e5f2');
  body.addColorStop(0.74, '#7e95ad');
  body.addColorStop(1, '#3f5269');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -104);
  ctx.bezierCurveTo(17, -88, 27, -46, 28, 4);
  ctx.bezierCurveTo(28, 38, 20, 60, 12, 66);
  ctx.lineTo(-12, 66);
  ctx.bezierCurveTo(-20, 60, -28, 38, -28, 4);
  ctx.bezierCurveTo(-27, -46, -17, -88, 0, -104);
  ctx.fill();
  // Spine highlight + panel rings.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-6, -84); ctx.quadraticCurveTo(-11, -20, -8, 44); ctx.stroke();
  ctx.strokeStyle = 'rgba(25,38,55,0.28)'; ctx.lineWidth = 1.3;
  for (const y of [-38, -2, 34]) {
    ctx.beginPath(); ctx.ellipse(0, y, 27 - Math.abs(y) * 0.06, 6, 0, 0.15, Math.PI - 0.15); ctx.stroke();
  }
  // Exhaust nozzle.
  ctx.fillStyle = '#222a35';
  ctx.beginPath(); ctx.ellipse(0, 64, 13, 6.5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = st.throttle > 0.55 ? '#ffb35c' : '#4a3a30';
  ctx.beginPath(); ctx.ellipse(0, 64, 8.5, 4, 0, 0, 7); ctx.fill();

  // Canopy glass with sky reflection and a moving glint.
  const glass = ctx.createLinearGradient(-13, -78, 13, -34);
  glass.addColorStop(0, '#bfe6ff');
  glass.addColorStop(0.45, '#3d6f96');
  glass.addColorStop(1, '#12283e');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(0, -82);
  ctx.bezierCurveTo(12, -74, 15, -52, 12, -34);
  ctx.bezierCurveTo(6, -26, -6, -26, -12, -34);
  ctx.bezierCurveTo(-15, -52, -12, -74, 0, -82);
  ctx.fill();
  ctx.fillStyle = `rgba(255,255,255,${0.35 + 0.25 * Math.sin(t * 1.7)})`;
  ctx.beginPath(); ctx.ellipse(-5, -64, 3.4, 10, 0.35, 0, 7); ctx.fill();
  // Pilot silhouette.
  ctx.fillStyle = 'rgba(10,18,28,0.75)';
  ctx.beginPath(); ctx.arc(0, -48, 6.4, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -36, 8.5, 6, 0, 0, 7); ctx.fill();

  // Nav lights: red port, green starboard, white strobe.
  const blink = (t % 1.15) < 0.09;
  const lights = [[-170, 44, '#ff4444', true], [170, 44, '#38ff88', true], [0, 70, '#ffffff', blink]];
  for (const [lx, ly, col, on] of lights) {
    if (!on) continue;
    const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, 17);
    g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.55 + st.night * 0.45;
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(lx, ly, 17, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(lx, ly, 3.2, 0, 7); ctx.fill();
  }
  // Damage smoke tint.
  if (st.damage > 0.45) {
    ctx.fillStyle = `rgba(30,28,30,${(st.damage - 0.45) * 0.5})`;
    ctx.beginPath(); ctx.ellipse(6, 30, 20, 34, 0.2, 0, 7); ctx.fill();
  }
  ctx.restore();
}

// Cockpit frame for the alternate camera.
export function drawCockpit(ctx, W, H, st) {
  ctx.save();
  const g = ctx.createLinearGradient(0, H * 0.62, 0, H);
  g.addColorStop(0, 'rgba(16,20,28,0)');
  g.addColorStop(0.35, 'rgba(16,20,28,0.92)');
  g.addColorStop(1, '#0b0e14');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, H * 0.86);
  ctx.quadraticCurveTo(W * 0.5, H * 0.66, W, H * 0.86);
  ctx.lineTo(W, H);
  ctx.closePath(); ctx.fill();
  // Canopy pillars.
  ctx.strokeStyle = 'rgba(10,13,18,0.9)'; ctx.lineWidth = 26; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(W * 0.06, H); ctx.quadraticCurveTo(W * 0.1, H * 0.4, W * 0.3, -20); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W * 0.94, H); ctx.quadraticCurveTo(W * 0.9, H * 0.4, W * 0.7, -20); ctx.stroke();
  // Nose.
  const nose = ctx.createLinearGradient(0, H * 0.8, 0, H);
  nose.addColorStop(0, '#7e95ad'); nose.addColorStop(1, '#33465c');
  ctx.fillStyle = nose;
  ctx.beginPath();
  ctx.moveTo(W / 2, H * 0.8);
  ctx.quadraticCurveTo(W * 0.56, H * 0.92, W * 0.58, H);
  ctx.lineTo(W * 0.42, H);
  ctx.quadraticCurveTo(W * 0.44, H * 0.92, W / 2, H * 0.8);
  ctx.fill();
  ctx.restore();
}

// ---------- particles ----------
export class Particles {
  constructor() { this.list = []; }
  spawn(p) { if (this.list.length < 900) this.list.push(p); }
  burst(x, y, z, n, color, speed, life, size, grav = 0) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, b = Math.acos(2 * Math.random() - 1);
      const s = speed * (0.3 + Math.random() * 0.7);
      this.spawn({
        x, y, z,
        vx: Math.sin(b) * Math.cos(a) * s, vy: Math.cos(b) * s, vz: Math.sin(b) * Math.sin(a) * s,
        life: life * (0.5 + Math.random() * 0.8), age: 0, color, size, grav, grow: 0,
      });
    }
  }
  update(dt) {
    for (const p of this.list) {
      p.age += dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.vy -= (p.grav || 0) * dt;
      if (p.drag) { const d = Math.max(0, 1 - p.drag * dt); p.vx *= d; p.vy *= d; p.vz *= d; }
    }
    this.list = this.list.filter((p) => p.age < p.life);
  }
  draw(ctx, cam) {
    const items = [];
    for (const p of this.list) {
      const pr = cam.project(p.x, p.y, p.z);
      if (pr) items.push({ p, pr });
    }
    items.sort((a, b) => b.pr.z - a.pr.z);
    for (const { p, pr } of items) {
      const t = p.age / p.life;
      const r = Math.max(0.6, (p.size + (p.grow || 0) * p.age) * pr.s);
      const a = (p.alpha ?? 0.8) * (1 - t) * Math.min(1, t * 6 + 0.25);
      if (p.soft) {
        const g = ctx.createRadialGradient(pr.x, pr.y, 0, pr.x, pr.y, r);
        g.addColorStop(0, css(p.color, a));
        g.addColorStop(1, css(p.color, 0));
        ctx.fillStyle = g;
      } else {
        ctx.fillStyle = css(p.color, a);
      }
      ctx.beginPath(); ctx.arc(pr.x, pr.y, r, 0, 7); ctx.fill();
    }
  }
}

// ---------- rings & orbs ----------
export function drawRing(ctx, cam, ring, state, time) {
  const p = cam.project(ring.x, ring.y, ring.z);
  if (!p || p.z > 4200) return null;
  const R = ring.r * p.s;
  if (R < 3) return p;
  const pulse = state === 'next' ? 1 + Math.sin(time * 4.2) * 0.035 : 1;
  const col = state === 'next' ? [255, 196, 64] : state === 'done' ? [90, 230, 150] : [110, 210, 255];
  const alpha = state === 'done' ? 0.35 : state === 'next' ? 1 : 0.62;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(p.x, p.y, R * 0.72, p.x, p.y, R * 1.22);
  glow.addColorStop(0, css(col, 0));
  glow.addColorStop(0.78, css(col, 0.4 * alpha));
  glow.addColorStop(1, css(col, 0));
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(p.x, p.y, R * 1.22 * pulse, 0, 7); ctx.fill();
  ctx.restore();

  ctx.strokeStyle = css(col, alpha);
  ctx.lineWidth = Math.max(2, R * 0.075);
  ctx.beginPath(); ctx.arc(p.x, p.y, R * pulse, 0, 7); ctx.stroke();
  ctx.strokeStyle = `rgba(255,255,255,${0.9 * alpha})`;
  ctx.lineWidth = Math.max(1, R * 0.028);
  ctx.beginPath(); ctx.arc(p.x, p.y, R * 0.9 * pulse, 0, 7); ctx.stroke();
  // Rotating chevron dashes show the way through.
  ctx.strokeStyle = css(col, alpha);
  ctx.lineWidth = Math.max(2, R * 0.05);
  ctx.lineCap = 'round';
  const rot = time * (state === 'next' ? 1.15 : 0.4);
  for (let i = 0; i < 8; i++) {
    const a = rot + (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, R * 1.06 * pulse, a, a + 0.34);
    ctx.stroke();
  }
  // Light beads around the rim.
  for (let i = 0; i < 12; i++) {
    const a = -rot * 0.7 + (i / 12) * Math.PI * 2;
    const bx = p.x + Math.cos(a) * R * pulse, by = p.y + Math.sin(a) * R * pulse;
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    ctx.beginPath(); ctx.arc(bx, by, Math.max(1.2, R * 0.035), 0, 7); ctx.fill();
  }
  return p;
}

export function drawOrb(ctx, cam, orb, time) {
  const bob = Math.sin(time * 2.1 + orb.z * 0.01) * 4;
  const p = cam.project(orb.x, orb.y + bob, orb.z);
  if (!p || p.z > 3000) return;
  const R = Math.min(24, Math.max(3, 9.5 * p.s));
  const g = ctx.createRadialGradient(p.x - R * 0.3, p.y - R * 0.3, 1, p.x, p.y, R * 2.4);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.25, 'rgba(120,255,190,0.7)');
  g.addColorStop(1, 'rgba(60,255,170,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(p.x, p.y, R * 2.4, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(180,255,220,0.8)';
  ctx.lineWidth = Math.max(1, R * 0.14);
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, R * 1.5, R * 0.5, Math.sin(time * 1.6) * 0.5, 0, 7);
  ctx.stroke();
  if (R > 9) {
    ctx.fillStyle = '#06351f';
    ctx.font = `700 ${R * 0.95}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('F', p.x, p.y + 1);
  }
}

export { lerp, mixc };
