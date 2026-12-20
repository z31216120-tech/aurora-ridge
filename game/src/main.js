// Aurora Ridge — a three-mission flight game.
// Mission 1: dusk canyon rings. Mission 2: snowpeak slalom in a crosswind
// snow squall. Mission 3: aurora night approach and landing.
// Thread rings to build a combo, grab fuel orbs, mind the wind and
// turbulence, then put her down gently on the lit runway.

import {
  heightAt, valleyCenter, makeCamera, drawSky, drawTerrain, drawClouds,
  drawRunway, RUNWAY, WATER_Y, lerp, mixc, css,
} from './terrain.js';
import { drawAircraft, drawCockpit, Particles, drawRing, drawOrb } from './aircraft.js';
import {
  FONT, panel, text, drawHeadingTape, drawTapes, drawAttitude, drawRadar,
  drawGauges, drawMissionCard, drawWind, drawObjectiveMarker, drawPopups,
  drawWarning, drawVignette,
} from './hud.js';
import { Sound } from './audio.js';

const W = 1280, H = 800;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const sound = new Sound();
const particles = new Particles();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------- environments & missions ----------------
const ENVS = [
  { // dusk
    skyTop: [36, 30, 84], skyMid: [124, 60, 108], horizon: [255, 140, 78],
    fog: [233, 132, 98], sunAz: 0.42, sunEl: 0.10, sunColor: [255, 178, 94], sunR: 47,
    ambient: 1.06, snowLine: 330, lowland: [92, 116, 58], midland: [140, 92, 70],
    rock: [104, 78, 98], snow: [255, 228, 216], shore: [198, 160, 112],
    waterDeep: [26, 64, 98], waterLite: [255, 172, 112],
    cloud: [255, 208, 192], cloudShade: [152, 98, 130], cloudAlpha: 0.6,
    stars: 0.35, aurora: 0, night: 0.25, flare: 1, fogDist: 5400,
  },
  { // snowpeak day / squall
    skyTop: [66, 108, 162], skyMid: [138, 174, 206], horizon: [216, 230, 240],
    fog: [206, 221, 233], sunAz: -0.72, sunEl: 0.5, sunColor: [255, 245, 222], sunR: 38,
    ambient: 1.12, snowLine: 205, lowland: [94, 118, 86], midland: [112, 118, 122],
    rock: [92, 99, 112], snow: [249, 252, 255], shore: [172, 170, 152],
    waterDeep: [30, 82, 112], waterLite: [192, 226, 246],
    cloud: [242, 247, 252], cloudShade: [158, 174, 196], cloudAlpha: 1,
    stars: 0, aurora: 0, night: 0, flare: 0.3, fogDist: 3900,
  },
  { // aurora night
    skyTop: [5, 9, 34], skyMid: [15, 33, 66], horizon: [36, 82, 98],
    fog: [34, 66, 88], sunAz: -0.55, sunEl: 0.44, sunColor: [222, 236, 255], sunR: 29,
    ambient: 0.8, snowLine: 300, lowland: [33, 58, 51], midland: [43, 62, 72],
    rock: [52, 65, 87], snow: [206, 229, 249], shore: [90, 101, 97],
    waterDeep: [10, 35, 59], waterLite: [142, 222, 212],
    cloud: [72, 92, 122], cloudShade: [33, 45, 70], cloudAlpha: 0.5,
    stars: 1, aurora: 1, night: 1, flare: 0, fogDist: 4700,
  },
];

const MISSIONS = [
  {
    tag: 'MISSION 1 · DUSK CANYON', name: 'Dusk Canyon', rings: 6, time: 160,
    objective: 'Thread every ring, then land', windBase: 2.5, gust: 2, turb: 0.15,
    precip: null, desc: 'Golden hour over the canyon lake.',
  },
  {
    tag: 'MISSION 2 · SNOWPEAK SLALOM', name: 'Snowpeak Slalom', rings: 8, time: 190,
    objective: 'Slalom the peaks — mind the crosswind', windBase: 11, gust: 8, turb: 0.65,
    precip: 'snow', desc: 'A snow squall and a mean crosswind.',
  },
  {
    tag: 'MISSION 3 · AURORA APPROACH', name: 'Aurora Approach', rings: 7, time: 190,
    objective: 'Night rings, then land under the aurora', windBase: 5, gust: 4, turb: 0.35,
    precip: null, desc: 'Follow the lights home.',
  },
];

function buildCourse(mission) {
  const rings = [];
  for (let i = 0; i < mission.rings; i++) {
    const z = -780 - i * 470;
    const x = valleyCenter(z) + Math.sin(i * 1.65) * 150;
    const ground = heightAt(x, z);
    const y = Math.max(ground + 185, 300 + Math.sin(i * 2.1) * 95);
    rings.push({ x, y, z, r: 62, done: false, missed: false });
  }
  const orbs = [];
  for (let i = 0; i < mission.rings - 1; i += 2) {
    const a = rings[i], b = rings[i + 1];
    orbs.push({
      x: (a.x + b.x) / 2 + 60, y: (a.y + b.y) / 2 - 30, z: (a.z + b.z) / 2, taken: false,
    });
  }
  return { rings, orbs };
}

// ---------------- game state ----------------
const G = {
  mode: 'title', // title | play | crash | complete
  missionIdx: 0,
  selected: 0,
  time: 0,
  plane: null,
  rings: [], orbs: [], nextRing: 0,
  score: 0, combo: 0, comboTimer: 0, ringsDone: 0, perfects: 0, orbsGot: 0,
  timeLeft: 0, fuel: 1, hull: 1, gear: 0, gearTarget: 0,
  throttle: 0.72, camMode: 0, paused: false, showHelp: false,
  popups: [], buttons: [], wind: { x: 0, z: 0 }, shake: 0,
  crashReason: '', result: null, landed: false, rollout: 0,
  warnMsg: '', warnBeep: 0, lowPassCd: 0, totalScore: 0, grades: [],
  demo: null, shotTime: 12.4,
};

function freshPlane() {
  return {
    x: valleyCenter(320), y: 345, z: 340, heading: 0.02, pitch: 0.01, roll: 0,
    speed: 104, vy: 0, prevX: 0, prevY: 0, prevZ: 0,
  };
}

function startMission(idx) {
  G.missionIdx = idx;
  const m = MISSIONS[idx];
  const course = buildCourse(m);
  G.rings = course.rings; G.orbs = course.orbs;
  G.nextRing = 0; G.ringsDone = 0; G.perfects = 0; G.orbsGot = 0;
  G.score = 0; G.combo = 0; G.comboTimer = 0;
  G.timeLeft = m.time; G.fuel = 1; G.hull = 1;
  G.gear = 0; G.gearTarget = 0; G.throttle = 0.72;
  G.plane = freshPlane();
  G.popups = []; G.landed = false; G.rollout = 0; G.result = null;
  G.paused = false; G.mode = 'play';
  particles.list = [];
  popup(W / 2, H * 0.3, m.name.toUpperCase(), m.objective, '#ffffff', 40);
}

function popup(x, y, txt, sub = '', color = '#ffd166', size = 30) {
  G.popups.push({ x, y, text: txt, sub, color, size, age: 0, life: 1.7 });
}

function comboMult() { return Math.min(5, 1 + Math.floor(G.combo / 2)); }

// ---------------- input ----------------
const keys = {};
let pointer = null;
addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys[e.code] = true;
  sound.init();
  if (e.repeat) return;
  if (G.mode === 'title') {
    if (e.code === 'Digit1') G.selected = 0;
    if (e.code === 'Digit2') G.selected = 1;
    if (e.code === 'Digit3') G.selected = 2;
    if (e.code === 'ArrowLeft') G.selected = (G.selected + 2) % 3;
    if (e.code === 'ArrowRight') G.selected = (G.selected + 1) % 3;
    if (e.code === 'Enter' || e.code === 'Space') { sound.click(); startMission(G.selected); }
  } else if (G.mode === 'play') {
    if (e.code === 'KeyG') { G.gearTarget = G.gearTarget ? 0 : 1; sound.gear(); }
    if (e.code === 'KeyC') G.camMode = (G.camMode + 1) % 2;
    if (e.code === 'KeyP' || e.code === 'Escape') G.paused = !G.paused;
    if (e.code === 'KeyH') G.showHelp = !G.showHelp;
    if (e.code === 'KeyR') startMission(G.missionIdx);
    if (e.code === 'KeyM') sound.setMuted(!sound.muted);
  } else if (G.mode === 'crash' || G.mode === 'complete') {
    if (e.code === 'Enter' || e.code === 'KeyR') {
      if (G.mode === 'complete' && G.missionIdx < 2) startMission(G.missionIdx + 1);
      else if (G.mode === 'complete') { G.mode = 'title'; }
      else startMission(G.missionIdx);
    }
    if (e.code === 'Escape') G.mode = 'title';
  }
});
addEventListener('keyup', (e) => { keys[e.code] = false; });

function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
}
canvas.addEventListener('pointerdown', (e) => {
  sound.init();
  const p = canvasPos(e);
  for (const b of G.buttons) {
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      sound.click(); b.fn(); return;
    }
  }
  pointer = p;
});
canvas.addEventListener('pointermove', (e) => { if (pointer) pointer = canvasPos(e); });
addEventListener('pointerup', () => { pointer = null; });

// ---------------- simulation ----------------
function windAt(time) {
  const m = MISSIONS[G.missionIdx];
  const gust = Math.sin(time * 0.5) * 0.5 + Math.sin(time * 1.37 + 2) * 0.35 + Math.sin(time * 3.1) * 0.15;
  const dir = 1.15 + Math.sin(time * 0.07) * 0.5; // mostly crosswind
  const mag = m.windBase + gust * m.gust;
  return { x: Math.sin(dir) * mag, z: -Math.cos(dir) * mag * 0.4, gust };
}

function crash(reason) {
  G.mode = 'crash';
  G.crashReason = reason;
  G.shake = 1;
  const p = G.plane;
  particles.burst(p.x, p.y + 4, p.z, 90, [255, 150, 60], 34, 1.6, 3.2, 14);
  particles.burst(p.x, p.y + 6, p.z, 50, [60, 58, 62], 16, 2.6, 5, -4);
  sound.crash();
  sound.update(0, 0, false);
}

function completeMission(landingBonus, touchdown) {
  const timeBonus = Math.round(Math.max(0, G.timeLeft) * 2);
  const hullBonus = Math.round(G.hull * 200);
  G.score += landingBonus + timeBonus + hullBonus;
  const maxApprox = MISSIONS[G.missionIdx].rings * 620 + 1100;
  const ratio = G.score / maxApprox;
  const grade = ratio > 0.78 ? 'S' : ratio > 0.6 ? 'A' : ratio > 0.42 ? 'B' : 'C';
  G.result = { landingBonus, timeBonus, hullBonus, grade, touchdown };
  G.grades[G.missionIdx] = grade;
  G.totalScore = G.grades.reduce((s, _, i) => s + (i === G.missionIdx ? G.score : 0), G.totalScore && G.missionIdx === 0 ? 0 : G.totalScore);
  G.mode = 'complete';
  sound.fanfare();
  sound.update(0, 0, false);
}

function segmentHitsRing(p, ring) {
  // Segment prev->now vs ring disc (normal ~ course direction -Z tilted
  // toward the next ring). Returns centre distance at crossing or -1.
  const dz = p.z - p.prevZ;
  if (Math.abs(dz) < 0.001) return -1;
  const t = (ring.z - p.prevZ) / dz;
  if (t < 0 || t > 1) return -1;
  const ix = lerp(p.prevX, p.x, t), iy = lerp(p.prevY, p.y, t);
  return Math.hypot(ix - ring.x, iy - ring.y);
}

function update(dt) {
  G.time += dt;
  for (const p of G.popups) p.age += dt;
  G.popups = G.popups.filter((p) => p.age < p.life);
  particles.update(dt);
  G.shake = Math.max(0, G.shake - dt * 1.6);

  if (G.mode === 'title') { updateDemo(dt); return; }
  if (G.mode !== 'play' || G.paused) return;

  const p = G.plane, m = MISSIONS[G.missionIdx];
  p.prevX = p.x; p.prevY = p.y; p.prevZ = p.z;

  // Controls.
  const pitchIn = (keys.ArrowUp || keys.KeyW ? 1 : 0) - (keys.ArrowDown || keys.KeyS ? 1 : 0);
  const rollIn = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0);
  let wantRoll = rollIn * 0.95;
  let wantPitch = pitchIn * 0.42;
  if (pointer) { // mouse steering: offset from centre banks / pitches
    wantRoll = clamp((pointer.x - W / 2) / (W * 0.32), -1, 1) * 0.95;
    wantPitch = clamp((H / 2 - pointer.y) / (H * 0.32), -1, 1) * 0.42;
  }
  const yawIn = (keys.KeyE ? 1 : 0) - (keys.KeyQ ? 1 : 0);
  if (keys.ShiftLeft || keys.ShiftRight || keys.Equal) G.throttle = clamp(G.throttle + dt * 0.55, 0, 1);
  if (keys.ControlLeft || keys.ControlRight || keys.Minus) G.throttle = clamp(G.throttle - dt * 0.55, 0, 1);
  if (keys.Digit1) G.throttle = 0.35;
  if (keys.Digit2) G.throttle = 0.65;
  if (keys.Digit3) G.throttle = 1;

  // Turbulence: layered sine bumps scaled by mission + gust.
  const w = windAt(G.time);
  G.wind = w;
  const turb = m.turb * (0.6 + Math.abs(w.gust));
  const bumpR = Math.sin(G.time * 2.3) * 0.05 + Math.sin(G.time * 5.7 + 1) * 0.03;
  const bumpP = Math.sin(G.time * 1.9 + 3) * 0.03 + Math.sin(G.time * 4.3) * 0.018;

  p.roll += (wantRoll + bumpR * turb * 2.2 - p.roll) * Math.min(1, dt * 3.2);
  const stall = p.speed < 54;
  const targetPitch = wantPitch + bumpP * turb * 2 - (stall ? 0.34 : 0);
  p.pitch += (targetPitch - p.pitch) * Math.min(1, dt * 2.6);
  p.pitch = clamp(p.pitch, -0.6, 0.55);

  const turn = clamp(Math.tan(p.roll) * 9.8 / Math.max(p.speed, 42), -0.85, 0.85);
  p.heading += (turn + yawIn * 0.16) * dt;

  // Energy: throttle sets target speed, climbing bleeds it, diving gains.
  const brake = keys.Space ? 0.45 : 1;
  const targetSpeed = (G.fuel > 0 ? 46 + G.throttle * 128 : 52) * brake;
  p.speed += (targetSpeed - p.speed) * dt * 0.45 - Math.sin(p.pitch) * 26 * dt;
  p.speed = clamp(p.speed, 30, 196);
  if (G.gear > 0.5) p.speed -= dt * 2.2;

  const fx = Math.sin(p.heading), fz = -Math.cos(p.heading);
  p.vy = Math.sin(p.pitch) * p.speed - (stall ? (54 - p.speed) * 0.55 : 0);
  p.x += (fx * Math.cos(p.pitch) * p.speed + w.x) * dt;
  p.z += (fz * Math.cos(p.pitch) * p.speed + w.z) * dt;
  p.y += p.vy * dt;
  p.y = Math.min(p.y, 1150);

  G.gear += clamp(G.gearTarget - G.gear, -dt * 0.7, dt * 0.7);
  G.fuel = Math.max(0, G.fuel - dt * (0.0022 + G.throttle * 0.0042));
  G.timeLeft -= dt;
  if (G.comboTimer > 0) {
    G.comboTimer -= dt;
    if (G.comboTimer <= 0) G.combo = 0;
  }
  G.lowPassCd = Math.max(0, G.lowPassCd - dt);

  const ground = heightAt(p.x, p.z);
  const agl = p.y - ground;

  // Contrail + wingtip vortices + damage smoke.
  const rx = Math.cos(p.heading), rz = Math.sin(p.heading);
  for (const dir of [-1, 1]) {
    particles.spawn({
      x: p.x + rx * dir * 16.5, y: p.y - 1, z: p.z + rz * dir * 16.5,
      vx: -fx * 4, vy: -1.2, vz: -fz * 4,
      life: 2.4, age: 0, color: [245, 248, 255], size: 1.5, grow: 4.6,
      alpha: 0.5 + Math.abs(p.roll) * 0.3, soft: true,
    });
  }
  if (G.hull < 0.55 && Math.random() < 0.7) {
    particles.spawn({
      x: p.x, y: p.y + 2, z: p.z, vx: -fx * 8, vy: 3, vz: -fz * 8,
      life: 1.8, age: 0, color: [52, 50, 54], size: 2.4, grow: 6, alpha: 0.5, soft: true,
    });
  }

  // Rings.
  const ring = G.rings[G.nextRing];
  if (ring && !G.landed) {
    const hit = segmentHitsRing(p, ring);
    if (hit >= 0 && hit < ring.r) {
      ring.done = true;
      G.ringsDone++;
      G.combo++;
      G.comboTimer = 12;
      const mult = comboMult();
      const perfect = hit < 17;
      if (perfect) G.perfects++;
      const pts = (100 + (perfect ? 50 : 0)) * mult;
      G.score += pts;
      popup(W / 2, H * 0.34, perfect ? `PERFECT +${pts}` : `+${pts}`,
        G.combo > 1 ? `${G.combo} ring combo` : '', perfect ? '#7dffb0' : '#ffd166', perfect ? 36 : 30);
      particles.burst(ring.x, ring.y, ring.z, 46, [255, 209, 102], 30, 1.1, 2.4, 6);
      sound.ring(G.combo, perfect);
      G.nextRing++;
    } else if (p.z < ring.z - 260) {
      ring.missed = true;
      G.combo = 0; G.comboTimer = 0;
      popup(W / 2, H * 0.34, 'RING MISSED', 'combo lost', '#ff9a9a', 28);
      sound.miss();
      G.nextRing++;
    }
  }

  // Fuel orbs.
  for (const orb of G.orbs) {
    if (orb.taken) continue;
    if (Math.hypot(p.x - orb.x, p.y - orb.y, p.z - orb.z) < 42) {
      orb.taken = true;
      G.orbsGot++;
      G.fuel = Math.min(1, G.fuel + 0.2);
      G.score += 25;
      popup(W / 2, H * 0.4, '+FUEL', '', '#7dffb0', 26);
      particles.burst(orb.x, orb.y, orb.z, 30, [110, 255, 180], 22, 0.9, 2.2, 4);
      sound.pickup();
    }
  }

  // Low-pass bonus.
  if (agl < 40 && agl > 8 && p.speed > 98 && G.lowPassCd <= 0 && !G.landed) {
    G.score += 15;
    G.lowPassCd = 2.4;
    popup(W / 2, H * 0.62, 'LOW PASS +15', '', '#9fd0ff', 22);
  }

  // Ground contact.
  const onRunway = Math.abs(p.x - RUNWAY.x) < RUNWAY.wid / 2 + 8
    && p.z < RUNWAY.z + RUNWAY.len / 2 && p.z > RUNWAY.z - RUNWAY.len / 2;
  if (G.landed) {
    p.y = RUNWAY.elev + 3;
    p.pitch *= 0.9; p.roll *= 0.9;
    p.speed = Math.max(0, p.speed - dt * 26);
    p.x += fx * p.speed * dt; p.z += fz * p.speed * dt;
    G.rollout += dt;
    if (p.speed < 6 || G.rollout > 4) completeMission(G.landingBonus || 0, G.touchdown);
  } else if (p.y <= ground + 3.2) {
    if (ground < WATER_Y + 1) { crash('You ditched in the lake.'); return; }
    if (onRunway && G.gear > 0.85 && p.vy > -11 && p.speed < 96 && Math.abs(p.roll) < 0.34) {
      // Touchdown: grade the landing.
      const vsScore = clamp(1 - Math.abs(p.vy) / 11, 0, 1);
      const centreScore = clamp(1 - Math.abs(p.x - RUNWAY.x) / (RUNWAY.wid / 2), 0, 1);
      const speedScore = clamp(1 - Math.abs(p.speed - 62) / 40, 0, 1);
      G.landingBonus = Math.round(150 + 350 * (vsScore * 0.5 + centreScore * 0.3 + speedScore * 0.2));
      G.touchdown = { vs: p.vy, offset: p.x - RUNWAY.x, speed: p.speed };
      G.landed = true; G.rollout = 0;
      p.y = RUNWAY.elev + 3;
      popup(W / 2, H * 0.34, vsScore > 0.8 ? 'GREASED IT' : 'TOUCHDOWN', `landing bonus +${G.landingBonus}`, '#7dffb0', 34);
      particles.burst(p.x, p.y, p.z, 26, [230, 230, 235], 13, 0.8, 2.6, 5);
      sound.thud(false);
    } else if (onRunway && G.gear <= 0.85) {
      crash('Belly landing — gear was up. Press G on final.');
      return;
    } else if (p.vy > -8.5 && p.speed < 88 && Math.abs(p.roll) < 0.4) {
      // Rough scrape: bounce off with damage.
      p.y = ground + 14;
      p.pitch = Math.max(p.pitch, 0.16);
      G.hull -= 0.3;
      G.shake = 0.8;
      popup(W / 2, H * 0.4, 'HULL DAMAGE', 'that was not a runway', '#ff9a9a', 28);
      particles.burst(p.x, ground + 4, p.z, 34, [200, 160, 110], 20, 1, 2.6, 12);
      sound.thud(true);
      if (G.hull <= 0) { crash('The airframe gave up.'); return; }
    } else {
      crash(onRunway ? 'Too hard, too fast. Flare before touchdown.' : 'You flew into the terrain.');
      return;
    }
  }

  if (G.timeLeft <= 0) { crash('Out of time — the light is gone.'); return; }
  if (G.fuel <= 0 && agl < 60) { crash('Fuel exhausted short of the runway.'); return; }

  // Warnings.
  G.warnMsg = '';
  const distRunway = Math.hypot(p.x - RUNWAY.x, p.z - (RUNWAY.z + RUNWAY.len / 2));
  if (stall) G.warnMsg = '⚠ STALL — nose down, add power';
  else if (agl < 75 && p.vy < -9 && !onRunway) G.warnMsg = '⚠ PULL UP';
  else if (distRunway < 900 && p.y < RUNWAY.elev + 190 && G.gear < 0.85 && !G.landed) G.warnMsg = '⚠ GEAR — press G';
  else if (G.fuel < 0.16) G.warnMsg = '⚠ LOW FUEL — grab a green orb';
  if (G.warnMsg) {
    G.warnBeep -= dt;
    if (G.warnBeep <= 0) { sound.warn(); G.warnBeep = 1.1; }
  }

  sound.update(G.throttle, clamp(p.speed / 180, 0, 1), true);
}

function updateDemo(dt) {
  if (!G.demo) G.demo = freshPlane();
  const p = G.demo;
  const tx = valleyCenter(p.z - 650);
  const wantHeading = Math.atan2(tx - p.x, 650);
  let dh = wantHeading - p.heading;
  dh = Math.atan2(Math.sin(dh), Math.cos(dh));
  p.roll += (clamp(dh * 1.6, -0.55, 0.55) - p.roll) * dt * 1.6;
  p.heading += Math.sin(p.roll) * 0.32 * dt;
  p.pitch = Math.sin(G.time * 0.4) * 0.05;
  p.speed = 112;
  p.x += Math.sin(p.heading) * p.speed * dt;
  p.z += -Math.cos(p.heading) * p.speed * dt;
  p.y = 355 + Math.sin(G.time * 0.33) * 42;
  if (p.z < -3900) G.demo = freshPlane();
  const rx = Math.cos(p.heading), rz = Math.sin(p.heading);
  for (const dir of [-1, 1]) {
    particles.spawn({
      x: p.x + rx * dir * 16.5, y: p.y - 1, z: p.z + rz * dir * 16.5,
      vx: 0, vy: -1.2, vz: 0, life: 2.4, age: 0,
      color: [245, 248, 255], size: 1.5, grow: 4.6, alpha: 0.32, soft: true,
    });
  }
}

// ---------------- rendering ----------------
function currentPlane() { return G.mode === 'title' ? (G.demo || freshPlane()) : G.plane; }

function render() {
  const env = ENVS[G.mode === 'title' ? 0 : G.missionIdx];
  const p = currentPlane();
  const time = SHOT ? G.shotTime : G.time;

  let cam;
  if (G.camMode === 1 && G.mode === 'play') {
    cam = makeCamera(p.x, p.y + 4, p.z, p.heading, p.pitch - 0.02, p.roll * 0.85, W, H);
  } else {
    const back = 54, up = 8.5;
    const cx = p.x - Math.sin(p.heading) * back;
    const cz = p.z + Math.cos(p.heading) * back;
    const shakeX = G.shake ? (Math.random() - 0.5) * G.shake * 9 : 0;
    const shakeY = G.shake ? (Math.random() - 0.5) * G.shake * 9 : 0;
    cam = makeCamera(cx + shakeX * 0.1, p.y + up + shakeY * 0.1, cz,
      p.heading, p.pitch * 0.5 + 0.035, p.roll * 0.3, W, H);
  }

  drawSky(ctx, W, H, env, cam, time);
  drawClouds(ctx, env, cam, time, true);
  drawTerrain(ctx, W, H, env, cam, time);
  drawRunway(ctx, env, cam, time);

  // Course furniture, far to near.
  const furniture = [];
  G.rings.forEach((ring, i) => {
    const pr = cam.project(ring.x, ring.y, ring.z);
    if (pr) furniture.push({ z: pr.z, fn: () => drawRing(ctx, cam, ring, i === G.nextRing ? 'next' : ring.done ? 'done' : 'todo', time) });
  });
  for (const orb of G.orbs) {
    if (orb.taken) continue;
    const pr = cam.project(orb.x, orb.y, orb.z);
    if (pr) furniture.push({ z: pr.z, fn: () => drawOrb(ctx, cam, orb, time) });
  }
  furniture.sort((a, b) => b.z - a.z).forEach((f) => f.fn());

  // Plane ground shadow.
  if (G.camMode === 0) {
    const gy = Math.max(heightAt(p.x, p.z), WATER_Y);
    const sp = cam.project(p.x, gy + 1, p.z);
    if (sp && p.y - gy < 420) {
      const a = clamp(0.4 - (p.y - gy) / 1100, 0, 0.4);
      ctx.fillStyle = `rgba(8,10,18,${a})`;
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.y, 52 * sp.s * 0.55, 13 * sp.s * 0.55, 0, 0, 7);
      ctx.fill();
    }
  }

  particles.draw(ctx, cam);
  drawClouds(ctx, env, cam, time, false);

  // The jet.
  if (G.camMode === 1 && G.mode === 'play') {
    drawCockpit(ctx, W, H, {});
  } else if (G.mode !== 'crash') {
    const pp = cam.project(p.x, p.y, p.z);
    const px = pp ? pp.x : W / 2;
    const py = (pp ? pp.y : H * 0.58) + 18;
    drawAircraft(ctx, px, py, 0.94, {
      roll: p.roll, pitchVis: p.pitch, throttle: G.mode === 'title' ? 0.66 : G.throttle,
      gear: G.mode === 'title' ? 0 : G.gear, time, night: env.night,
      damage: 1 - G.hull,
    });
  }

  drawPrecip(env, time, p);
  drawSpeedStreaks(p);
  drawVignette(ctx, W, H, env.night > 0.5 ? 0.42 : 0.3);

  G.buttons = [];
  if (G.mode === 'title') drawTitle();
  else if (G.mode === 'play' || G.mode === 'crash' || G.mode === 'complete') {
    drawHUD(env, cam, p, time);
    if (G.mode === 'crash') drawEndScreen(false);
    if (G.mode === 'complete') drawEndScreen(true);
    if (G.paused) drawPaused();
    if (G.showHelp) drawHelp();
  }
  drawPopups(ctx, G.popups);
}

function drawPrecip(env, time, p) {
  const m = MISSIONS[G.missionIdx];
  if (G.mode === 'title' || m.precip !== 'snow') return;
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 240; i++) {
    const seed = i * 37.7;
    const x = ((seed * 13.1 + time * (60 + (i % 5) * 22) + G.wind.x * time * 9) % (W + 60) + W + 60) % (W + 60) - 30;
    const y = ((seed * 7.3 + time * (130 + (i % 7) * 30)) % (H + 40) + H + 40) % (H + 40) - 20;
    const r = 1 + (i % 3) * 0.9;
    ctx.globalAlpha = 0.35 + (i % 4) * 0.16;
    ctx.beginPath(); ctx.arc(x + Math.sin(time * 2 + seed) * 9, y, r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  void env; void p;
}

function drawSpeedStreaks(p) {
  if (G.mode !== 'play' || p.speed < 138) return;
  const a = clamp((p.speed - 138) / 260, 0, 0.24);
  ctx.strokeStyle = `rgba(255,255,255,${a})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 22; i++) {
    const ang = (i / 22) * Math.PI * 2 + G.time * 0.7;
    const r0 = 330 + ((i * 53 + G.time * 900) % 190);
    const x0 = W / 2 + Math.cos(ang) * r0, y0 = H / 2 + Math.sin(ang) * r0 * 0.72;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + Math.cos(ang) * 46, y0 + Math.sin(ang) * 33);
    ctx.stroke();
  }
}

function drawHUD(env, cam, p, time) {
  const m = MISSIONS[G.missionIdx];
  const headingDeg = ((p.heading * 180 / Math.PI) % 360 + 360) % 360;
  drawMissionCard(ctx, m, G.ringsDone, G.rings.length, G.score, comboMult(),
    G.comboTimer / 12, G.timeLeft);
  drawHeadingTape(ctx, W, headingDeg);
  drawWind(ctx, W, G.wind);
  drawTapes(ctx, W, H, p.speed * 1.944, Math.max(0, (p.y - 26) * 3.281));
  drawAttitude(ctx, 104, H - 118, 62, p.roll, p.pitch);
  drawRadar(ctx, 268, H - 118, 62, p, G.rings, G.nextRing, RUNWAY, time);
  drawGauges(ctx, W, H, {
    throttle: G.throttle, fuel: G.fuel, hull: G.hull, gear: G.gear, vs: p.vy * 196.85,
  });
  // Objective marker.
  const ring = G.rings[G.nextRing];
  if (ring && !G.landed) {
    const pr = cam.project(ring.x, ring.y, ring.z);
    const dist = Math.hypot(p.x - ring.x, p.y - ring.y, p.z - ring.z);
    drawObjectiveMarker(ctx, W, H, pr, dist, `RING ${G.nextRing + 1}`);
  } else if (!G.landed) {
    const tx = RUNWAY.x, tz = RUNWAY.z + RUNWAY.len / 2;
    const pr = cam.project(tx, RUNWAY.elev + 26, tz);
    const dist = Math.hypot(p.x - tx, p.z - tz);
    drawObjectiveMarker(ctx, W, H, pr, dist, G.gear > 0.85 ? 'RUNWAY' : 'LAND · GEAR G', '#7dffb0');
  }
  drawWarning(ctx, W, H, G.warnMsg, time);
  if (sound.muted) text(ctx, 'MUTED (M)', W - 24, H - 24, 13, '#9fb6cc', 700, 'right');
}

function button(x, y, w, h, label, fn, primary = false) {
  ctx.fillStyle = primary ? 'rgba(255,150,60,0.92)' : 'rgba(14,24,42,0.78)';
  ctx.strokeStyle = primary ? 'rgba(255,220,180,0.9)' : 'rgba(170,210,255,0.45)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 13); ctx.fill(); ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 7, 18, primary ? '#2a1503' : '#eef5ff', 800, 'center');
  G.buttons.push({ x, y, w, h, fn });
}

function drawTitle() {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, 'rgba(10,8,30,0.42)');
  grad.addColorStop(0.45, 'rgba(10,8,30,0)');
  grad.addColorStop(1, 'rgba(10,8,30,0.55)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  text(ctx, 'AURORA RIDGE', W / 2, 128, 84, '#ffffff', 900, 'center');
  text(ctx, 'three flights · one runway home', W / 2, 168, 21, '#ffd9ae', 600, 'center');

  const cardW = 352, gap = 26, x0 = W / 2 - (cardW * 3 + gap * 2) / 2, y = 470;
  MISSIONS.forEach((m, i) => {
    const x = x0 + i * (cardW + gap);
    const sel = i === G.selected;
    panel(ctx, x, y, cardW, 168, 18, sel ? 0.72 : 0.5);
    if (sel) {
      ctx.strokeStyle = '#ffb35c'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.roundRect(x, y, cardW, 168, 18); ctx.stroke();
    }
    text(ctx, `${i + 1}`, x + 26, y + 52, 34, sel ? '#ffb35c' : '#9fd0ff', 900);
    text(ctx, m.name, x + 62, y + 50, 24, '#ffffff', 800);
    text(ctx, m.desc, x + 26, y + 86, 16, '#cfe4ff', 600);
    text(ctx, `${m.rings} rings · ${Math.floor(m.time / 60)}:${String(m.time % 60).padStart(2, '0')} · wind ${m.windBase > 8 ? 'strong' : m.windBase > 4 ? 'moderate' : 'light'}`,
      x + 26, y + 118, 15, '#9fb6cc', 600);
    if (G.grades[i]) text(ctx, `best grade  ${G.grades[i]}`, x + 26, y + 146, 15, '#7dffb0', 800);
    G.buttons.push({ x, y, w: cardW, h: 168, fn: () => { G.selected = i; startMission(i); } });
  });

  button(W / 2 - 150, 668, 300, 56, `▶  FLY ${MISSIONS[G.selected].name.toUpperCase()}`, () => startMission(G.selected), true);
  text(ctx, 'Arrows / WASD fly · Shift/Ctrl throttle · G gear · C camera · mouse steers · H help',
    W / 2, 762, 15.5, 'rgba(238,245,255,0.85)', 600, 'center');
}

function drawEndScreen(won) {
  ctx.fillStyle = won ? 'rgba(6,18,26,0.45)' : 'rgba(26,6,8,0.5)';
  ctx.fillRect(0, 0, W, H);
  const w = 560, x = W / 2 - w / 2, y = 150;
  panel(ctx, x, y, w, won ? 430 : 330, 22, 0.78);
  if (won) {
    const r = G.result;
    text(ctx, 'MISSION COMPLETE', W / 2, y + 66, 40, '#ffffff', 900, 'center');
    text(ctx, MISSIONS[G.missionIdx].name, W / 2, y + 100, 19, '#9fd0ff', 700, 'center');
    // Grade medallion.
    ctx.fillStyle = r.grade === 'S' ? '#ffd166' : '#ffb35c';
    ctx.beginPath(); ctx.arc(W / 2, y + 168, 44, 0, 7); ctx.fill();
    text(ctx, r.grade, W / 2, y + 188, 56, '#2a1503', 900, 'center');
    const rows = [
      ['Rings', `${G.ringsDone}/${G.rings.length}  ·  ${G.perfects} perfect`],
      ['Fuel orbs', `${G.orbsGot}`],
      ['Landing bonus', `+${r.landingBonus}`],
      ['Time bonus', `+${r.timeBonus}`],
      ['Hull bonus', `+${r.hullBonus}`],
      ['SCORE', `${G.score}`],
    ];
    rows.forEach(([k, v], i) => {
      const ry = y + 248 + i * 30;
      text(ctx, k, x + 70, ry, 17, '#cfe4ff', 600);
      text(ctx, v, x + w - 70, ry, 17, i === rows.length - 1 ? '#ffd166' : '#ffffff', 800, 'right');
    });
    if (G.missionIdx < 2) {
      button(W / 2 - 230, y + 448, 300, 54, `NEXT: ${MISSIONS[G.missionIdx + 1].name.toUpperCase()}`, () => startMission(G.missionIdx + 1), true);
      button(W / 2 + 90, y + 448, 140, 54, 'MENU', () => { G.mode = 'title'; });
    } else {
      text(ctx, 'Campaign complete — all three flights home. ✈', W / 2, y + 448, 18, '#7dffb0', 800, 'center');
      button(W / 2 - 110, y + 468, 220, 54, 'BACK TO MENU', () => { G.mode = 'title'; }, true);
    }
  } else {
    text(ctx, 'AIRCRAFT LOST', W / 2, y + 72, 42, '#ff8a7a', 900, 'center');
    text(ctx, G.crashReason, W / 2, y + 118, 19, '#ffe4de', 600, 'center');
    text(ctx, `Rings ${G.ringsDone}/${G.rings.length}   ·   Score ${G.score}`, W / 2, y + 164, 18, '#cfe4ff', 700, 'center');
    button(W / 2 - 230, y + 206, 300, 54, '↻  FLY IT AGAIN', () => startMission(G.missionIdx), true);
    button(W / 2 + 90, y + 206, 140, 54, 'MENU', () => { G.mode = 'title'; });
    text(ctx, 'Enter retries · Esc for menu', W / 2, y + 296, 14.5, '#9fb6cc', 600, 'center');
  }
}

function drawPaused() {
  ctx.fillStyle = 'rgba(6,10,20,0.55)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'PAUSED', W / 2, H / 2 - 10, 52, '#ffffff', 900, 'center');
  text(ctx, 'P to resume · R restart · H controls', W / 2, H / 2 + 34, 18, '#cfe4ff', 600, 'center');
}

function drawHelp() {
  const w = 520, x = W / 2 - w / 2, y = 170;
  panel(ctx, x, y, w, 400, 20, 0.85);
  text(ctx, 'CONTROLS', W / 2, y + 52, 30, '#ffffff', 900, 'center');
  const rows = [
    ['↑ ↓ / W S', 'pitch (climb / descend)'],
    ['← → / A D', 'bank & turn'],
    ['Q / E', 'rudder'],
    ['Shift / Ctrl', 'throttle up / down'],
    ['1 / 2 / 3', 'throttle presets'],
    ['Space', 'air brake'],
    ['G', 'landing gear'],
    ['C', 'chase / cockpit camera'],
    ['Mouse hold', 'steer toward pointer'],
    ['P · H · M · R', 'pause · help · mute · restart'],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, x + 56, y + 100 + i * 30, 16.5, '#ffd166', 800);
    text(ctx, v, x + 240, y + 100 + i * 30, 16.5, '#eef5ff', 600);
  });
}

// ---------------- screenshot poses ----------------
function setupShot(name) {
  if (name === 'title') {
    G.mode = 'title';
    G.demo = { x: valleyCenter(-900), y: 372, z: -900, heading: 0.06, pitch: 0.02, roll: 0.3, speed: 112, vy: 0 };
    G.selected = 0;
    prefillTrail(G.demo);
    return;
  }
  if (name === 'play') {
    startMission(0); G.popups = [];
    const ring = G.rings[1];
    G.rings[0].done = true; G.ringsDone = 1; G.nextRing = 1;
    G.score = 640; G.combo = 3; G.comboTimer = 9; G.timeLeft = 121;
    G.plane = {
      x: ring.x - 96, y: ring.y + 26, z: ring.z + 452,
      heading: Math.atan2(ring.x - (ring.x - 96), 452), pitch: 0.03, roll: 0.3,
      speed: 121, vy: 3, prevX: 0, prevY: 0, prevZ: 0,
    };
    G.throttle = 0.78; G.wind = { x: 3, z: -1 };
    prefillTrail(G.plane);
  } else if (name === 'ring') {
    startMission(1); G.popups = [];
    const ring = G.rings[3];
    for (let i = 0; i < 3; i++) G.rings[i].done = true;
    G.ringsDone = 3; G.nextRing = 3;
    G.score = 1850; G.combo = 5; G.comboTimer = 10; G.timeLeft = 104;
    G.plane = {
      x: ring.x + 42, y: ring.y + 8, z: ring.z + 268,
      heading: Math.atan2(-42, 268), pitch: 0.0, roll: -0.38,
      speed: 128, vy: 0, prevX: 0, prevY: 0, prevZ: 0,
    };
    G.throttle = 0.84; G.wind = { x: 13, z: -4 };
    popup(W / 2, H * 0.3, 'PERFECT +400', '5 ring combo', '#7dffb0', 38);
    G.popups[0].age = 0.35;
    prefillTrail(G.plane);
  } else if (name === 'land') {
    startMission(2); G.popups = [];
    for (const r of G.rings) r.done = true;
    G.ringsDone = G.rings.length; G.nextRing = G.rings.length;
    G.score = 2640; G.timeLeft = 68; G.fuel = 0.46;
    G.plane = {
      x: 58, y: 130, z: -3670, heading: -0.12, pitch: -0.055, roll: 0.07,
      speed: 69, vy: -3.8, prevX: 0, prevY: 0, prevZ: 0,
    };
    G.throttle = 0.4; G.gear = 1; G.gearTarget = 1; G.wind = { x: 5, z: -2 };
    prefillTrail(G.plane);
  }
  G.mode = name === 'title' ? 'title' : 'play';
}

function prefillTrail(p) {
  particles.list = [];
  const fx = Math.sin(p.heading), fz = -Math.cos(p.heading);
  const rx = Math.cos(p.heading), rz = Math.sin(p.heading);
  for (let i = 0; i < 42; i++) {
    const back = i * 9.5;
    for (const dir of [-1, 1]) {
      particles.spawn({
        x: p.x - fx * back + rx * dir * (16.5 + i * 0.12) + Math.sin(i * 0.6) * 1.5,
        y: p.y - 1 - i * 0.55 + Math.cos(i * 0.5) * 1.2,
        z: p.z - fz * back + rz * dir * (16.5 + i * 0.12),
        vx: 0, vy: 0, vz: 0, life: 3, age: i * 0.055,
        color: [245, 248, 255], size: 1.7, grow: 5.2, alpha: 0.55, soft: true,
      });
    }
  }
}

// ---------------- boot / loop ----------------
G.demo = freshPlane();
if (SHOT) setupShot(SHOT);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!SHOT) update(dt);
  else { for (const p of G.popups) p.age = Math.min(p.age, 0.4); }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

export { css, mixc, FONT };
