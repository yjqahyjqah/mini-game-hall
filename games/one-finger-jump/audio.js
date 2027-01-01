class JumpAudio {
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

  tone(freqStart, freqEnd, dur, type = "sine", vol = 0.16, delay = 0) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  playJump(isDouble = false) {
    if (isDouble) {
      this.tone(420, 880, 0.13, "triangle", 0.18);
    } else {
      this.tone(240, 560, 0.12, "sine", 0.18);
    }
  }

  playSpring() {
    this.tone(260, 1080, 0.24, "triangle", 0.22);
  }

  playStar(streak = 1) {
    const base = 587 + Math.min(8, streak) * 55;
    this.tone(base, base * 1.35, 0.1, "sine", 0.15);
  }

  playFever() {
    [523, 659, 784, 1046].forEach((f, i) => {
      this.tone(f, f * 1.05, 0.16, "triangle", 0.18, i * 0.05);
    });
  }

  playSmash() {
    this.tone(220, 90, 0.14, "sawtooth", 0.16);
  }

  playGameOver() {
    this.tone(320, 110, 0.35, "sawtooth", 0.2);
    this.tone(220, 75, 0.4, "triangle", 0.18, 0.12);
  }
}

window.JumpAudio = JumpAudio;
