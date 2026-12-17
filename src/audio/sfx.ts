/**
 * Zero-dependency Web Audio API cartoon sound effects synthesizer.
 * Handles browser autoplay unlock, async resume, and master compression
 * so SFX are crisp and reliably audible on desktop, iOS, and Android.
 */
class SoundEffectsEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;

  constructor() {
    try {
      this.muted = localStorage.getItem('kib_muted') === '1';
    } catch {
      this.muted = false;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem('kib_muted', this.muted ? '1' : '0');
    } catch {
      // ignore storage errors
    }
    if (!this.muted) {
      this.unlock();
      this.playPlaceCryptid();
    }
    return this.muted;
  }

  /**
   * Call from any user gesture (pointerdown / click / touchstart / keydown)
   * to create and unlock the AudioContext on mobile and desktop browsers.
   */
  public unlock(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx } = graph;

    if (ctx.state !== 'running') {
      void ctx.resume().catch(() => {
        // Browser may still require a direct click/touch event
      });
    }

    // Play a 1-sample silent buffer to satisfy strict iOS Safari audio unlock
    try {
      const silent = ctx.createBuffer(1, 1, ctx.sampleRate);
      const src = ctx.createBufferSource();
      src.buffer = silent;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // ignore if browser disallows before resume
    }
  }

  private ensureGraph(): { ctx: AudioContext; out: AudioNode } | null {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
      compressor.ratio.setValueAtTime(6, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.85, this.ctx.currentTime);

      this.masterGain.connect(compressor);
      compressor.connect(this.ctx.destination);
    }

    return { ctx: this.ctx, out: this.masterGain! };
  }

  private withAudio(playFn: (ctx: AudioContext, out: AudioNode) => void): void {
    if (this.muted) return;
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, out } = graph;

    if (ctx.state === 'running') {
      playFn(ctx, out);
      return;
    }

    void ctx
      .resume()
      .then(() => {
        if (!this.muted && ctx.state === 'running') {
          playFn(ctx, out);
        }
      })
      .catch(() => {
        // Ignore autoplay rejection until next user gesture
      });
  }

  public playUiPop(): void {
    this.withAudio((ctx, out) => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(840, now + 0.08);
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(gain).connect(out);
      osc.start(now);
      osc.stop(now + 0.11);
    });
  }

  public playErrorBonk(): void {
    this.withAudio((ctx, out) => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(115, now + 0.16);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain).connect(out);
      osc.start(now);
      osc.stop(now + 0.19);
    });
  }

  public playPlaceCryptid(): void {
    this.withAudio((ctx, out) => {
      const now = ctx.currentTime;
      const notes = [330, 440, 659.25];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const t = now + idx * 0.05;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.34, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        osc.connect(gain).connect(out);
        osc.start(t);
        osc.stop(t + 0.15);
      });
    });
  }

  public playSell(): void {
    this.withAudio((ctx, out) => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(780, now + 0.08);
      osc.frequency.exponentialRampToValueAtTime(1080, now + 0.16);
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      osc.connect(gain).connect(out);
      osc.start(now);
      osc.stop(now + 0.2);
    });
  }

  public playBoulderThump(): void {
    this.withAudio((ctx, out) => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.2);
      gain.gain.setValueAtTime(0.5, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain).connect(out);
      osc.start(now);
      osc.stop(now + 0.23);
    });
  }

  public playMothmanZap(): void {
    this.withAudio((ctx, out) => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1040, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.14);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(gain).connect(out);
      osc.start(now);
      osc.stop(now + 0.16);
    });
  }

  public playChupacabraSnap(): void {
    this.withAudio((ctx, out) => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(210, now + 0.08);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(gain).connect(out);
      osc.start(now);
      osc.stop(now + 0.1);
    });
  }

  public playEnemyDefeated(): void {
    this.withAudio((ctx, out) => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(587.33, now);
      osc.frequency.exponentialRampToValueAtTime(987.77, now + 0.11);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(gain).connect(out);
      osc.start(now);
      osc.stop(now + 0.14);
    });
  }

  public playCameraSnap(): void {
    this.withAudio((ctx, out) => {
      const now = ctx.currentTime;

      // Crisp mechanical shutter click
      const bufferSize = Math.floor(ctx.sampleRate * 0.09);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(1200, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.45, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      noise.connect(filter).connect(gain).connect(out);
      noise.start(now);

      // Uh-oh camera beep
      const beep = ctx.createOscillator();
      const beepGain = ctx.createGain();
      beep.type = 'triangle';
      beep.frequency.setValueAtTime(1320, now);
      beep.frequency.setValueAtTime(880, now + 0.06);
      beepGain.gain.setValueAtTime(0.28, now);
      beepGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      beep.connect(beepGain).connect(out);
      beep.start(now);
      beep.stop(now + 0.17);
    });
  }

  public playLensBlinded(): void {
    this.withAudio((ctx, out) => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(740, now);
      osc.frequency.exponentialRampToValueAtTime(1380, now + 0.09);
      osc.frequency.exponentialRampToValueAtTime(1040, now + 0.18);
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain).connect(out);
      osc.start(now);
      osc.stop(now + 0.21);
    });
  }

  public playFogCloud(): void {
    this.withAudio((ctx, out) => {
      const now = ctx.currentTime;
      const bufferSize = Math.floor(ctx.sampleRate * 0.65);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1050, now);
      filter.frequency.exponentialRampToValueAtTime(260, now + 0.6);
      filter.Q.setValueAtTime(1.1, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.45, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);

      noise.connect(filter).connect(gain).connect(out);
      noise.start(now);
    });
  }

  public playWaveStart(): void {
    this.withAudio((ctx, out) => {
      const now = ctx.currentTime;
      const notes = [392, 493.88, 587.33];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const t = now + idx * 0.085;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.34, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
        osc.connect(gain).connect(out);
        osc.start(t);
        osc.stop(t + 0.22);
      });
    });
  }

  public playPolaroidEject(stars: number): void {
    this.withAudio((ctx, out) => {
      const now = ctx.currentTime;

      // Mechanical Polaroid whirr-eject
      const whirr = ctx.createOscillator();
      const whirrGain = ctx.createGain();
      whirr.type = 'sawtooth';
      whirr.frequency.setValueAtTime(140, now);
      whirr.frequency.linearRampToValueAtTime(240, now + 0.18);
      whirrGain.gain.setValueAtTime(0.16, now);
      whirrGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      whirr.connect(whirrGain).connect(out);
      whirr.start(now);
      whirr.stop(now + 0.21);

      // Reward jingle (or sad trombone on 0 stars!)
      const melody =
        stars === 3
          ? [523.25, 659.25, 783.99, 1046.5]
          : stars === 2
            ? [440, 554.37, 659.25]
            : stars === 1
              ? [392, 440]
              : [311.13, 293.66, 277.18, 233.08];

      melody.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = stars === 0 ? 'sawtooth' : 'triangle';
        const t = now + 0.2 + idx * 0.11;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(stars === 0 ? 0.22 : 0.34, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        osc.connect(gain).connect(out);
        osc.start(t);
        osc.stop(t + 0.3);
      });
    });
  }
}

export const sfx = new SoundEffectsEngine();
