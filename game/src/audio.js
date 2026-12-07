// Striker Showdown — audio.js
// All sound is synthesized with WebAudio: no audio files, nothing fetched.
// One job: kick thumps, whistles and crowd cheers.

export class SoundBank {
  constructor() {
    this.context = null;
    this.muted = false;
    this.cheerGain = null;
  }

  ensure() {
    if (!this.context) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      this.context = new Ctor();
    }
    if (this.context && this.context.state === 'suspended') void this.context.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  // Short low thump for a kick or a tackle.
  kick(power = 1) {
    if (!this.context || this.muted) return;
    const t = this.context.currentTime;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150 + 60 * power, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.12);
    gain.gain.setValueAtTime(0.5 * power, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(gain).connect(this.context.destination);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  // Two-tone referee whistle: one blast, or three for full time.
  whistle(blasts = 1) {
    if (!this.context || this.muted) return;
    for (let i = 0; i < blasts; i++) {
      const t = this.context.currentTime + i * 0.35;
      const osc = this.context.createOscillator();
      const gain = this.context.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(2350, t);
      osc.frequency.setValueAtTime(1980, t + 0.09);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain).connect(this.context.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    }
  }

  // Filtered noise swell: the crowd roaring after a goal.
  cheer(intensity = 1) {
    if (!this.context || this.muted) return;
    const duration = 1.6;
    const t = this.context.currentTime;
    const length = Math.floor(this.context.sampleRate * duration);
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    const filter = this.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.6;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.35 * intensity, t + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    source.connect(filter).connect(gain).connect(this.context.destination);
    source.start(t);
  }

  // Soft click for menu buttons and kickoff.
  click() {
    if (!this.context || this.muted) return;
    const t = this.context.currentTime;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = 'triangle';
    osc.frequency.value = 660;
    gain.gain.setValueAtTime(0.15, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    osc.connect(gain).connect(this.context.destination);
    osc.start(t);
    osc.stop(t + 0.09);
  }
}
