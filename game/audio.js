// audio.js — TUMBLEWORKS tiny synth: WebAudio beeps for place, snap, boom and win.
// No audio files; everything is generated. Silent until the first user gesture.
export class SoundBank {
  constructor() { this.ctx = null; this.enabled = true; }
  ensure() {
    if (!this.ctx) {
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }
  blip(freq, dur, type = 'sine', gain = 0.08) {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.ctx.destination);
    o.start(t); o.stop(t + dur);
  }
  place() { this.blip(520, 0.09, 'triangle', 0.07); }
  snap() { this.blip(180, 0.12, 'square', 0.06); this.blip(90, 0.16, 'sawtooth', 0.05); }
  boom() {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(28, t + 0.5);
    g.gain.setValueAtTime(0.22, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    o.connect(g); g.connect(this.ctx.destination); o.start(t); o.stop(t + 0.6);
    this.blip(1400, 0.08, 'square', 0.04);
  }
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.blip(f, 0.18, 'triangle', 0.09), i * 110)); }
}
