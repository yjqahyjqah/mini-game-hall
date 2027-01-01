class BeeAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastShot = 0;
  }

  ensure() {
    if (this.muted) return null;
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
    }
    if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  beep(f1, f2, dur, type = "square", vol = 0.08, delay = 0) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, f2), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  playShot(isP2 = false) {
    const now = performance.now();
    if (now - this.lastShot < 60) return;
    this.lastShot = now;
    this.beep(isP2 ? 980 : 840, 260, 0.06, "square", 0.055);
  }

  playHit() {
    this.beep(360, 140, 0.07, "sawtooth", 0.09);
  }

  playExplode(big = false) {
    this.beep(big ? 190 : 260, 42, big ? 0.34 : 0.18, "sawtooth", big ? 0.18 : 0.12);
    if (big) this.beep(120, 35, 0.38, "triangle", 0.15, 0.04);
  }

  playDive() {
    this.beep(660, 330, 0.22, "triangle", 0.07);
  }

  playPowerup() {
    [523, 659, 880].forEach((f, i) => this.beep(f, f * 1.08, 0.09, "triangle", 0.11, i * 0.05));
  }

  playWaveClear() {
    [440, 554, 659, 880].forEach((f, i) => this.beep(f, f, 0.14, "square", 0.09, i * 0.08));
  }

  playGameOver() {
    [330, 293, 246, 185].forEach((f, i) => this.beep(f, f * 0.9, 0.2, "sawtooth", 0.11, i * 0.13));
  }
}

window.BeeAudio = BeeAudio;
