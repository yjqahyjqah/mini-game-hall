class JunqiAudio {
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

  tone(f1, f2, dur, type = "sine", vol = 0.16, delay = 0) {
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

  playMove() { this.tone(320, 210, 0.07, "triangle", 0.14); }
  playCapture() { this.tone(520, 240, 0.14, "sawtooth", 0.16); }
  playTrade() { this.tone(240, 110, 0.22, "sawtooth", 0.18); }
  playBomb() {
    this.tone(160, 42, 0.35, "sawtooth", 0.24);
    this.tone(90, 35, 0.38, "triangle", 0.2, 0.04);
  }
  playWin() {
    [440, 554, 659, 880].forEach((f, i) => this.tone(f, f * 1.02, 0.22, "triangle", 0.18, i * 0.08));
  }
}

window.JunqiAudio = JunqiAudio;
