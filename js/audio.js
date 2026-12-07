// Áudio retrô sintetizado via Web Audio API (zero arquivos MP3 externos)

export class RetroAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.noiseBuffer = null;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.noiseBuffer = this._createNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlock() {
    this.ensureContext();
  }

  setMuted(muted) {
    this.muted = muted;
  }

  _createNoiseBuffer(ctx) {
    const length = ctx.sampleRate * 2.0;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  _playWhistleTone(startTime, duration) {
    const ctx = this.ctx;
    if (!ctx) return;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const master = ctx.createGain();

    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(2820, startTime);
    osc2.frequency.setValueAtTime(2975, startTime);

    // Efeito trinado de bolinha no apito
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(38, startTime);
    lfoGain.gain.setValueAtTime(95, startTime);
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);
    lfoGain.connect(osc2.frequency);

    master.gain.setValueAtTime(0.0001, startTime);
    master.gain.linearRampToValueAtTime(0.16, startTime + 0.02);
    master.gain.setValueAtTime(0.15, startTime + Math.max(0.03, duration - 0.04));
    master.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc1.connect(master);
    osc2.connect(master);
    master.connect(ctx.destination);

    osc1.start(startTime);
    osc2.start(startTime);
    lfo.start(startTime);
    osc1.stop(startTime + duration + 0.02);
    osc2.stop(startTime + duration + 0.02);
    lfo.stop(startTime + duration + 0.02);
  }

  playWhistle(kind = 'kickoff') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (kind === 'kickoff') {
      this._playWhistleTone(now, 0.42);
    } else if (kind === 'goal') {
      this._playWhistleTone(now, 0.16);
      this._playWhistleTone(now + 0.22, 0.36);
    } else if (kind === 'fulltime') {
      this._playWhistleTone(now, 0.2);
      this._playWhistleTone(now + 0.28, 0.2);
      this._playWhistleTone(now + 0.56, 0.65);
    } else {
      this._playWhistleTone(now, 0.22);
    }
  }

  playKick(power = 1.0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const p = Math.min(1.4, Math.max(0.4, power));

    // Grave do chute
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145 * p, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.11);

    gain.gain.setValueAtTime(0.32 * Math.min(1, p), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);

    // Estalo do couro
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(900, now);
      filter.Q.setValueAtTime(1.5, now);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.18 * Math.min(1, p), now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.06);
    }
  }

  playBounce(intensity = 0.5) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = Math.min(0.18, Math.max(0.03, intensity * 0.16));

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(105, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.065);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  playSave() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Batida firme nas luvas + pequeno assovio da torcida
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.12);
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);

    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1100, now);
      filter.Q.setValueAtTime(1.2, now);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.22, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.09);
    }
  }

  playPostHit() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const freqs = [435, 1112, 1865];
    const gains = [0.22, 0.14, 0.08];

    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.985, now + 0.42);

      gain.gain.setValueAtTime(gains[idx], now);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.45);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.46);
    });
  }

  playRagdollBonk() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Efeito cômico estilo desenho animado (apito descendente + boing)
    const slide = ctx.createOscillator();
    const sGain = ctx.createGain();
    slide.type = 'sine';
    slide.frequency.setValueAtTime(740, now);
    slide.frequency.exponentialRampToValueAtTime(210, now + 0.18);
    slide.frequency.exponentialRampToValueAtTime(490, now + 0.34);

    sGain.gain.setValueAtTime(0.16, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    slide.connect(sGain);
    sGain.connect(ctx.destination);
    slide.start(now);
    slide.stop(now + 0.38);

    // Boing elástico
    const boing = ctx.createOscillator();
    const bGain = ctx.createGain();
    boing.type = 'triangle';
    boing.frequency.setValueAtTime(190, now + 0.04);
    boing.frequency.linearRampToValueAtTime(380, now + 0.12);
    boing.frequency.linearRampToValueAtTime(140, now + 0.24);

    bGain.gain.setValueAtTime(0.18, now + 0.04);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

    boing.connect(bGain);
    bGain.connect(ctx.destination);
    boing.start(now + 0.04);
    boing.stop(now + 0.28);
  }

  playDribbleDash() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(1250, now + 0.11);
    filter.Q.setValueAtTime(2.0, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.14);
  }

  playGoalCelebration() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Fanfarra retrô 16-bit de gol
    const notes = [
      { freq: 523.25, t: 0.0, dur: 0.13 },
      { freq: 659.25, t: 0.13, dur: 0.13 },
      { freq: 783.99, t: 0.26, dur: 0.14 },
      { freq: 1046.5, t: 0.42, dur: 0.55 },
    ];

    notes.forEach(({ freq, t, dur }) => {
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc2.type = 'square';
      osc.frequency.setValueAtTime(freq, now + t);
      osc2.frequency.setValueAtTime(freq * 0.5, now + t);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2200, now + t);

      gain.gain.setValueAtTime(0.001, now + t);
      gain.gain.linearRampToValueAtTime(0.11, now + t + 0.02);
      gain.gain.setValueAtTime(0.1, now + t + dur - 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + t + dur);

      osc.connect(lp);
      osc2.connect(lp);
      lp.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + t);
      osc2.start(now + t);
      osc.stop(now + t + dur + 0.02);
      osc2.stop(now + t + dur + 0.02);
    });

    // Rugido da torcida sintetizado
    if (this.noiseBuffer) {
      const crowd = ctx.createBufferSource();
      crowd.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(650, now);
      filter.Q.setValueAtTime(0.7, now);

      const cGain = ctx.createGain();
      cGain.gain.setValueAtTime(0.001, now);
      cGain.gain.linearRampToValueAtTime(0.18, now + 0.25);
      cGain.gain.setValueAtTime(0.15, now + 1.1);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + 1.9);

      crowd.connect(filter);
      filter.connect(cGain);
      cGain.connect(ctx.destination);
      crowd.start(now);
      crowd.stop(now + 1.95);
    }
  }
}
