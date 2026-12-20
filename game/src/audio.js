// Aurora Ridge — all sound is synthesised with WebAudio (no assets):
// a turbine whine + exhaust rumble for the engine, filtered noise for
// wind, and small musical cues for rings, warnings and landings.

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(ctx.destination);

    // Engine: sawtooth core + sub sine through a throttle-driven lowpass.
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 420;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.osc1 = ctx.createOscillator(); this.osc1.type = 'sawtooth'; this.osc1.frequency.value = 68;
    this.osc2 = ctx.createOscillator(); this.osc2.type = 'sine'; this.osc2.frequency.value = 34;
    const g2 = ctx.createGain(); g2.gain.value = 0.7;
    this.osc1.connect(this.engineFilter);
    this.osc2.connect(g2); g2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.osc1.start(); this.osc2.start();

    // Shared noise buffer for wind / rumble / crash.
    const len = ctx.sampleRate * 2;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass'; this.windFilter.frequency.value = 700; this.windFilter.Q.value = 0.6;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    const wind = ctx.createBufferSource(); wind.buffer = this.noiseBuf; wind.loop = true;
    wind.connect(this.windFilter); this.windFilter.connect(this.windGain);
    this.windGain.connect(this.master); wind.start();
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.55;
  }

  // Called every frame while flying.
  update(throttle, speed01, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const eg = flying ? 0.028 + throttle * 0.085 : 0;
    this.engineGain.gain.setTargetAtTime(eg, t, 0.09);
    this.osc1.frequency.setTargetAtTime(58 + throttle * 128, t, 0.12);
    this.osc2.frequency.setTargetAtTime(29 + throttle * 64, t, 0.12);
    this.engineFilter.frequency.setTargetAtTime(320 + throttle * 1650, t, 0.12);
    this.windGain.gain.setTargetAtTime(flying ? speed01 * speed01 * 0.11 : 0, t, 0.15);
    this.windFilter.frequency.setTargetAtTime(480 + speed01 * 1150, t, 0.2);
  }

  tone(freq, dur, type = 'sine', vol = 0.16, when = 0, slideTo = null) {
    if (!this.ctx) return;
    const ctx = this.ctx, t0 = ctx.currentTime + when;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    o.connect(g); g.connect(this.master);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  noiseBurst(dur, vol, freqFrom, freqTo, when = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx, t0 = ctx.currentTime + when;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass';
    f.frequency.setValueAtTime(freqFrom, t0);
    f.frequency.exponentialRampToValueAtTime(Math.max(40, freqTo), t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t0); src.stop(t0 + dur + 0.05);
  }

  click() { this.tone(880, 0.07, 'triangle', 0.08); }
  ring(combo, perfect) {
    const base = 523.25 * Math.pow(2, Math.min(combo, 8) / 12);
    this.tone(base, 0.34, 'sine', 0.17);
    this.tone(base * 1.5, 0.42, 'sine', 0.13, 0.07);
    if (perfect) this.tone(base * 2, 0.55, 'triangle', 0.13, 0.14);
  }
  pickup() { this.tone(659, 0.16, 'triangle', 0.13); this.tone(988, 0.26, 'triangle', 0.12, 0.09); }
  miss() { this.tone(233, 0.3, 'sine', 0.1, 0, 175); }
  warn() { this.tone(1175, 0.11, 'square', 0.045); this.tone(1175, 0.11, 'square', 0.045, 0.16); }
  gear() { this.noiseBurst(0.22, 0.1, 900, 300); this.tone(196, 0.18, 'triangle', 0.08, 0.05); }
  thud(hard) {
    this.noiseBurst(hard ? 0.7 : 0.32, hard ? 0.5 : 0.22, 700, 70);
    this.tone(58, hard ? 0.7 : 0.34, 'sine', hard ? 0.42 : 0.2, 0, 34);
  }
  crash() {
    this.noiseBurst(1.5, 0.65, 2600, 60);
    this.tone(72, 1.3, 'sine', 0.45, 0, 28);
    this.noiseBurst(0.9, 0.25, 500, 90, 0.25);
  }
  fanfare() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
      this.tone(f, 0.55, 'triangle', 0.15, i * 0.13));
    this.tone(1318.5, 0.9, 'sine', 0.12, 0.56);
  }
}
