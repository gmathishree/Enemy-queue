(function (global) {
  "use strict";

  const EQ = (global.EQ = global.EQ || {});

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.masterGain = null;
      this.unlocked = false;
    }

    init() {
      if (this.unlocked) return;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.24;
        this.masterGain.connect(this.ctx.destination);
        this.unlocked = true;
      } catch (_err) {
        this.unlocked = false;
      }
    }

    unlock() {
      if (!this.unlocked) {
        this.init();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(function () {});
      }
    }

    setMuted(flag) {
      this.muted = Boolean(flag);
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.24, this.ctx.currentTime, 0.015);
      }
    }

    toggleMute() {
      this.setMuted(!this.muted);
      return this.muted;
    }

    _tone(type, freqStart, freqEnd, duration, gainVal, delay) {
      if (this.muted || !this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime + (delay || 0);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(40, freqStart), now);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainVal, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    _noise(duration, filterFreq, gainVal, delay) {
      if (this.muted || !this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime + (delay || 0);
      const sampleCount = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
      const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(filterFreq, now);
      filter.Q.value = 1.6;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start(now);
      src.stop(now + duration + 0.02);
    }

    playShoot() {
      this._tone("triangle", 760, 260, 0.08, 0.22);
      this._noise(0.045, 2200, 0.09);
    }

    playEnemyShoot() {
      this._tone("sawtooth", 260, 140, 0.09, 0.09);
    }

    playHit() {
      this._tone("square", 320, 180, 0.055, 0.12);
    }

    playShieldPing() {
      this._tone("sine", 980, 1280, 0.075, 0.16);
    }

    playDash() {
      this._noise(0.14, 1400, 0.22);
      this._tone("sine", 420, 140, 0.14, 0.14);
    }

    playSyncKill(combo) {
      const base = 440 * Math.pow(1.09, Math.min(combo || 1, 8));
      this._tone("triangle", base, base * 1.25, 0.14, 0.28, 0);
      this._tone("sine", base * 1.5, base * 2, 0.22, 0.22, 0.055);
      this._noise(0.12, 3200, 0.11, 0);
    }

    playDualSync() {
      this._tone("triangle", 523, 784, 0.14, 0.28, 0);
      this._tone("triangle", 659, 1046, 0.18, 0.26, 0.06);
      this._tone("sine", 784, 1568, 0.28, 0.24, 0.12);
    }

    playDesync() {
      this._tone("sawtooth", 210, 95, 0.28, 0.28, 0);
      this._tone("square", 155, 78, 0.32, 0.18, 0.05);
      this._noise(0.18, 600, 0.18, 0);
    }

    playHurt() {
      this._tone("sawtooth", 180, 58, 0.22, 0.34);
      this._noise(0.16, 480, 0.22);
    }

    playLaserCharge() {
      this._tone("sine", 240, 620, 0.22, 0.08);
    }

    playLaserFire() {
      this._tone("sawtooth", 560, 220, 0.14, 0.14);
    }

    playMinePulse() {
      this._tone("sine", 300, 110, 0.16, 0.1);
    }

    playWin() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        this._tone("triangle", freq, freq, 0.22, 0.24, idx * 0.09);
      });
    }

    playLose() {
      const notes = [330, 277.18, 220, 164.81];
      notes.forEach((freq, idx) => {
        this._tone("sawtooth", freq, freq * 0.96, 0.24, 0.18, idx * 0.1);
      });
    }

    playClick() {
      this._tone("sine", 620, 740, 0.05, 0.12);
    }
  }

  EQ.audio = new AudioEngine();
})(typeof window !== "undefined" ? window : globalThis);
