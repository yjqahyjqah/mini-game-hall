class BjAudio {
  constructor() { this.ctx = null; this.muted = false; }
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
  toggleMute() { this.muted = !this.muted; return this.muted; }
  tone(f1, f2, dur, type = "triangle", vol = 0.12, delay = 0) {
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
  playCard() { this.tone(420, 260, 0.05, "sine", 0.09); }
  playChip() { this.tone(1100, 1450, 0.06, "triangle", 0.11); }
  playWin() { [523, 659, 784].forEach((f, i) => this.tone(f, f * 1.04, 0.12, "triangle", 0.13, i * 0.06)); }
  playBust() { this.tone(240, 95, 0.22, "sawtooth", 0.13); }
}
window.BjAudio = BjAudio;
