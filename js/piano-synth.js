// Expressive Web Audio synthesizer: Grand Piano notes, backing tracks, tactile hit chimes, and live analyser

export function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class PianoSynth {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.analyser = null;
    this.freqData = null;

    this.musicVolume = 0.85;
    this.sfxVolume = 0.6;
    this.activeAudioEl = null;
    this.activeMediaNode = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.9;

      // Subtle compressor keeps chords & drums punchy without clipping
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.004;
      comp.release.value = 0.16;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.78;
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVolume;

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;

      this.musicGain.connect(comp);
      this.sfxGain.connect(comp);
      comp.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  setVolumes(musicVol, sfxVol) {
    this.musicVolume = Math.max(0, Math.min(1, musicVol));
    this.sfxVolume = Math.max(0, Math.min(1, sfxVol));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicVolume, this.ctx.currentTime, 0.02);
    }
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.02);
    }
  }

  connectAudioElement(audioEl) {
    const ctx = this.ensureContext();
    try {
      if (this.activeAudioEl !== audioEl) {
        if (this.activeMediaNode) {
          try { this.activeMediaNode.disconnect(); } catch {}
        }
        this.activeAudioEl = audioEl;
        this.activeMediaNode = ctx.createMediaElementSource(audioEl);
        this.activeMediaNode.connect(this.musicGain);
      }
    } catch (err) {
      // Fallback if element was already connected
      audioEl.volume = this.musicVolume;
    }
  }

  getEnergy() {
    if (!this.analyser || !this.freqData) return { bass: 0, mid: 0, high: 0, bars: [] };
    this.analyser.getByteFrequencyData(this.freqData);
    let bass = 0, mid = 0, high = 0;
    const len = this.freqData.length;
    for (let i = 0; i < 6 && i < len; i++) bass += this.freqData[i];
    for (let i = 6; i < 22 && i < len; i++) mid += this.freqData[i];
    for (let i = 22; i < 48 && i < len; i++) high += this.freqData[i];
    return {
      bass: bass / (6 * 255),
      mid: mid / (16 * 255),
      high: high / (26 * 255),
      bars: this.freqData,
    };
  }

  /**
   * Rich Grand Piano voice (fundamental + 2nd & 3rd harmonics + subtle lowpass hammer envelope)
   */
  playPianoNote(midi, duration = 0.55, velocity = 0.72, isBacking = false) {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const freq = midiToFreq(midi);
    const outGain = isBacking ? this.musicGain : this.musicGain;

    const noteGain = ctx.createGain();
    const peak = (isBacking ? 0.24 : 0.42) * velocity;
    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.linearRampToValueAtTime(peak, now + 0.008);
    noteGain.gain.exponentialRampToValueAtTime(peak * 0.48, now + 0.12);
    noteGain.gain.exponentialRampToValueAtTime(0.0008, now + Math.max(0.24, duration + 0.35));

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(7200, freq * 7.5), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(700, freq * 2.1), now + Math.max(0.22, duration));
    filter.Q.value = 0.8;

    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);
    osc2.detune.value = 2.5;
    const g2 = ctx.createGain();
    g2.gain.value = 0.32;

    const osc3 = ctx.createOscillator();
    osc3.type = 'sawtooth';
    osc3.frequency.setValueAtTime(freq, now);
    osc3.detune.value = -3;
    const g3 = ctx.createGain();
    g3.gain.value = isBacking ? 0.08 : 0.14;

    osc1.connect(filter);
    osc2.connect(g2); g2.connect(filter);
    osc3.connect(g3); g3.connect(filter);

    filter.connect(noteGain);
    noteGain.connect(outGain);

    const stopAt = now + Math.max(0.3, duration + 0.45);
    osc1.start(now);
    osc2.start(now);
    osc3.start(now);
    osc1.stop(stopAt);
    osc2.stop(stopAt);
    osc3.stop(stopAt);
  }

  /**
   * Warm synth / bass accompaniment voice for electronic & pop built-in songs
   */
  playSynthBass(midi, duration = 0.35, velocity = 0.55) {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const freq = midiToFreq(midi);

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, now);

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq * 0.5, now);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24 * velocity, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration + 0.08);

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);

    osc.start(now);
    sub.start(now);
    osc.stop(now + duration + 0.12);
    sub.stop(now + duration + 0.12);
  }

  playDrum(type, velocity = 0.65) {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;

    if (type === 'kick') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(148, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.12);
      gain.gain.setValueAtTime(0.42 * velocity, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.22);
    } else if (type === 'snare' || type === 'hat') {
      const len = type === 'snare' ? 0.13 : 0.045;
      const bufSize = Math.floor(ctx.sampleRate * len);
      const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = type === 'snare' ? 'bandpass' : 'highpass';
      filter.frequency.value = type === 'snare' ? 1800 : 6500;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime((type === 'snare' ? 0.24 : 0.11) * velocity, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + len);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      noise.start(now);
      noise.stop(now + len + 0.01);
    }
  }

  /**
   * Subtle crisp tactile click/chime when hitting tiles on YouTube / Local audio tracks
   */
  playHitAccent(lane = 0, quality = 'perfect') {
    if (this.sfxVolume <= 0.01) return;
    const ctx = this.ensureContext();
    const now = ctx.currentTime;

    // Gentle pentatonic chime pitched slightly by lane so hits feel musical
    const laneFreqs = [523.25, 659.25, 783.99, 1046.5];
    const baseFreq = laneFreqs[lane % 4];

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.02, now + 0.045);

    const gain = ctx.createGain();
    const amp = quality === 'perfect' ? 0.16 : 0.11;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(amp, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.075);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  /**
   * Iconic Magic Tiles discordant glass thud on wrong-lane tap or miss
   */
  playMissSound() {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(145, now);
    osc1.frequency.linearRampToValueAtTime(92, now + 0.22);
    osc2.frequency.setValueAtTime(154, now);
    osc2.frequency.linearRampToValueAtTime(98, now + 0.22);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 540;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.26, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.28);
    osc2.stop(now + 0.28);
  }
}
