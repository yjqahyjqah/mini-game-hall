class MotoAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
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
    if (this.muted) this.stopEngine();
    return this.muted;
  }

  updateEngine(speedRatio, isNitro) {
    if (this.muted) {
      this.stopEngine();
      return;
    }
    const ctx = this.ensure();
    if (!ctx) return;
    if (!this.engineOsc) {
      this.engineOsc = ctx.createOscillator();
      this.engineGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 340;
      this.engineOsc.type = "sawtooth";
      this.engineGain.gain.value = 0.03;
      this.engineOsc.connect(filter).connect(this.engineGain).connect(ctx.destination);
      this.engineOsc.start();
    }
    const targetFreq = 58 + speedRatio * 125 + (isNitro ? 45 : 0);
    this.engineOsc.frequency.setTargetAtTime(targetFreq, ctx.currentTime, 0.06);
    this.engineGain.gain.setTargetAtTime(0.02 + speedRatio * 0.03, ctx.currentTime, 0.06);
  }

  stopEngine() {
    if (this.engineOsc) {
      try { this.engineOsc.stop(); } catch (_) {}
      this.engineOsc.disconnect();
      this.engineOsc = null;
      this.engineGain = null;
    }
  }

  tone(f1, f2, dur, type = "triangle", vol = 0.14, delay = 0) {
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

  playNearMiss() { this.tone(540, 880, 0.11, "triangle", 0.14); }
  playPickup() { this.tone(660, 1180, 0.13, "sine", 0.15); }
  playNitro() { this.tone(180, 520, 0.22, "sawtooth", 0.15); }
  playCrash() { this.tone(150, 38, 0.34, "sawtooth", 0.22); }
  playCheckpoint() {
    [523, 659, 784].forEach((f, i) => this.tone(f, f * 1.05, 0.12, "triangle", 0.15, i * 0.06));
  }
  playFinish() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, f, 0.18, "triangle", 0.18, i * 0.09));
  }
}

window.MotoAudio = MotoAudio;
