// Lightweight Web Audio API sound effects (zero external assets required)
class SoundFXManager {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  ensureCtx() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  tone(freq, duration, type = 'triangle', volume = 0.08, slideTo = null) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playSwing() {
    this.tone(240, 0.11, 'triangle', 0.06, 95);
  }

  playHit() {
    this.tone(135, 0.09, 'sawtooth', 0.07, 55);
  }

  playAura() {
    this.tone(420, 0.25, 'sine', 0.08, 760);
    setTimeout(() => this.tone(640, 0.28, 'triangle', 0.06, 960), 90);
  }

  playWhirl() {
    this.tone(320, 0.22, 'sawtooth', 0.08, 130);
    setTimeout(() => this.tone(480, 0.18, 'triangle', 0.06, 190), 80);
  }

  playDash() {
    this.tone(180, 0.18, 'sawtooth', 0.09, 520);
  }

  playPickup() {
    this.tone(580, 0.08, 'sine', 0.06, 860);
  }

  playUpgradeSuccess() {
    this.tone(523, 0.12, 'triangle', 0.08);
    setTimeout(() => this.tone(659, 0.14, 'triangle', 0.08), 90);
    setTimeout(() => this.tone(784, 0.24, 'sine', 0.09), 180);
  }

  playUpgradeFail() {
    this.tone(220, 0.18, 'sawtooth', 0.08, 120);
    setTimeout(() => this.tone(140, 0.28, 'sawtooth', 0.07, 80), 120);
  }
}

export const soundFX = new SoundFXManager();
