// audio.js — all sound is synthesized with the Web Audio API: short
// oscillator bursts for hits, blocks and the round bell. No audio files,
// no network, and the game stays silent until the first user gesture.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  // Create the context on the first gesture; browsers block audio before it.
  unlock() {
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  // One short burst: frequency slide, gain envelope, done.
  blip(freqFrom, freqTo, seconds, type, gain) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), t + seconds);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  hit() { this.blip(220, 60, 0.12, 'square', 0.16); }
  heavyHit() { this.blip(160, 40, 0.22, 'sawtooth', 0.22); this.blip(90, 35, 0.2, 'square', 0.14); }
  specialHit() { this.blip(520, 90, 0.35, 'sawtooth', 0.24); this.blip(1040, 180, 0.3, 'triangle', 0.12); }
  block() { this.blip(700, 500, 0.06, 'triangle', 0.1); }
  whiff() { this.blip(300, 420, 0.05, 'sine', 0.05); }
  bell() { this.blip(880, 880, 0.5, 'sine', 0.18); this.blip(1320, 1320, 0.4, 'sine', 0.08); }
  ko() { this.blip(140, 30, 0.6, 'sawtooth', 0.22); }
}
