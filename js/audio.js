/**
 * Procedural Spatial Audio Engine (Web Audio API)
 * Muted by default. Generates an ambient harmonic acoustic drone,
 * crisp mechanical micro-clicks, and real-time frequency energy telemetry
 * to modulate the 3D WH-1000XM6 GLSL core and particle field.
 */

export class SpatialAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.analyser = null;
    this.freqData = null;
    this.isEnabled = false;
    this.droneNodes = [];
    this.lfoOsc = null;
  }

  _ensureContext() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.0;

    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 128;
    this.analyser.smoothingTimeConstant = 0.85;
    this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

    this.masterGain.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);

    this._buildAmbientDrone();
  }

  _buildAmbientDrone() {
    if (!this.ctx) return;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    filter.Q.value = 1.6;
    filter.connect(this.masterGain);

    // Slow LFO modulating lowpass cutoff for breathing acoustic space
    this.lfoOsc = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    this.lfoOsc.frequency.value = 0.14;
    lfoGain.gain.value = 180;
    this.lfoOsc.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    this.lfoOsc.start();

    // Warm harmonic chord: F#2, C#3, G#3, A#3
    const partials = [
      { freq: 92.5, type: 'sine', gain: 0.24 },
      { freq: 138.59, type: 'triangle', gain: 0.12 },
      { freq: 207.65, type: 'sine', gain: 0.08 },
      { freq: 233.08, type: 'sine', gain: 0.05 }
    ];

    partials.forEach((p) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = p.type;
      osc.frequency.value = p.freq;
      g.gain.value = p.gain;
      osc.connect(g);
      g.connect(filter);
      osc.start();
      this.droneNodes.push({ osc, gain: g });
    });
  }

  async toggle() {
    this._ensureContext();
    if (!this.ctx) return false;

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    this.isEnabled = !this.isEnabled;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
    this.masterGain.gain.linearRampToValueAtTime(
      this.isEnabled ? 0.26 : 0.0,
      now + 0.45
    );

    if (this.isEnabled) {
      this.playClick(1.2);
    }
    return this.isEnabled;
  }

  playClick(pitchMultiplier = 1.0) {
    if (!this.isEnabled || !this.ctx || this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(640 * pitchMultiplier, now);
    osc.frequency.exponentialRampToValueAtTime(220 * pitchMultiplier, now + 0.045);

    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);

    osc.connect(g);
    g.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.055);
  }

  playSoftChime() {
    if (!this.isEnabled || !this.ctx || this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    [554.37, 830.61].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.05);
      g.gain.setValueAtTime(0.05, now + idx * 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42 + idx * 0.05);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + idx * 0.05);
      osc.stop(now + 0.46 + idx * 0.05);
    });
  }

  sampleEnergy() {
    if (!this.isEnabled || !this.analyser || !this.freqData) return 0;
    this.analyser.getByteFrequencyData(this.freqData);
    let sum = 0;
    const bins = Math.min(20, this.freqData.length);
    for (let i = 0; i < bins; i++) {
      sum += this.freqData[i];
    }
    return Math.min(1, (sum / (bins * 255)) * 1.65);
  }
}
