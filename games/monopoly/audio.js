class MonoAudio {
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
  tone(f1, f2, dur, type = "triangle", vol = 0.13, delay = 0) {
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
  playDice() { [300, 420, 360, 520].forEach((f, i) => this.tone(f, f * 1.1, 0.05, "square", 0.06, i * 0.05)); }
  playStep() { this.tone(480, 560, 0.04, "sine", 0.08); }
  playCash() { this.tone(660, 990, 0.1, "triangle", 0.14); this.tone(880, 1320, 0.12, "triangle", 0.12, 0.06); }
  playPay() { this.tone(320, 170, 0.18, "sawtooth", 0.12); }
  playWin() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, f, 0.18, "triangle", 0.16, i * 0.1)); }
}
window.MonoAudio = MonoAudio;
