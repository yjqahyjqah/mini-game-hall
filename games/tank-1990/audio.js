class TankAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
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

  playStart() {
    const notes = [262, 330, 392, 523, 392, 523];
    notes.forEach((f, i) => this.beep(f, f, 0.11, "square", 0.08, i * 0.11));
  }
  playShoot() { this.beep(640, 180, 0.07, "square", 0.07); }
  playBrick() { this.beep(280, 120, 0.06, "sawtooth", 0.08); }
  playSteel() { this.beep(1100, 900, 0.05, "triangle", 0.09); }
  playExplode(big = false) {
    this.beep(big ? 160 : 220, 40, big ? 0.36 : 0.2, "sawtooth", big ? 0.18 : 0.13);
  }
  playPowerup() {
    [523, 659, 784, 1046].forEach((f, i) => this.beep(f, f * 1.05, 0.08, "square", 0.08, i * 0.05));
  }
  playStageClear() {
    [392, 494, 587, 784].forEach((f, i) => this.beep(f, f, 0.14, "square", 0.09, i * 0.09));
  }
  playGameOver() {
    [330, 293, 262, 196].forEach((f, i) => this.beep(f, f * 0.9, 0.22, "sawtooth", 0.11, i * 0.16));
  }
}

window.TankAudio = TankAudio;
