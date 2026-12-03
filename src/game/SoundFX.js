// Rich Layered Web Audio API Sound Effects (zero external assets required)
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

  tone(freq, duration, type = 'triangle', volume = 0.08, slideTo = null, delay = 0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  noiseBurst(duration = 0.08, volume = 0.06, cutoff = 1200) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = cutoff;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  }

  playSwing() {
    this.noiseBurst(0.07, 0.05, 1800);
    this.tone(310, 0.1, 'triangle', 0.055, 110);
  }

  playMountedSwing() {
    this.noiseBurst(0.11, 0.07, 1100);
    this.tone(190, 0.15, 'sawtooth', 0.07, 75);
    this.tone(420, 0.09, 'triangle', 0.04, 160, 0.02);
  }

  playHit() {
    // Punchy low impact + crisp metallic ring
    this.tone(125, 0.11, 'sine', 0.11, 42);
    this.noiseBurst(0.06, 0.07, 900);
    this.tone(680, 0.05, 'triangle', 0.035, 290);
  }

  playAura() {
    this.tone(420, 0.25, 'sine', 0.08, 760);
    this.tone(640, 0.28, 'triangle', 0.06, 980, 0.08);
  }

  playWhirl() {
    this.noiseBurst(0.18, 0.08, 1500);
    this.tone(320, 0.22, 'sawtooth', 0.08, 130);
    this.tone(480, 0.18, 'triangle', 0.06, 190, 0.07);
  }

  playDash() {
    this.noiseBurst(0.12, 0.07, 1300);
    this.tone(180, 0.18, 'sawtooth', 0.09, 520);
  }

  playEarthshatter() {
    this.tone(95, 0.34, 'sawtooth', 0.12, 32);
    this.noiseBurst(0.24, 0.1, 450);
  }

  playDragonRoar() {
    this.tone(240, 0.35, 'sawtooth', 0.1, 70);
    this.noiseBurst(0.28, 0.09, 900);
  }

  playLevelUp() {
    this.tone(523, 0.16, 'triangle', 0.09, null, 0);
    this.tone(659, 0.16, 'triangle', 0.09, null, 0.1);
    this.tone(784, 0.22, 'triangle', 0.1, null, 0.2);
    this.tone(1046, 0.35, 'sine', 0.1, null, 0.32);
  }

  playDeath() {
    this.tone(240, 0.28, 'sawtooth', 0.09, 140, 0);
    this.tone(160, 0.38, 'sawtooth', 0.08, 70, 0.18);
  }

  playPickup() {
    this.tone(580, 0.08, 'sine', 0.06, 860);
  }

  playUpgradeSuccess() {
    this.tone(523, 0.12, 'triangle', 0.08);
    this.tone(659, 0.14, 'triangle', 0.08, null, 0.09);
    this.tone(784, 0.24, 'sine', 0.09, null, 0.18);
  }

  playUpgradeFail() {
    this.tone(220, 0.18, 'sawtooth', 0.08, 120);
    this.tone(140, 0.28, 'sawtooth', 0.07, 80, 0.12);
  }
}

export const soundFX = new SoundFXManager();
