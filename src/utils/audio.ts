// Procedural Web Audio API sound effects for tactile parlor feedback

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  constructor() {
    try {
      this.muted = window.localStorage.getItem('split_steal_muted') === '1';
    } catch {
      this.muted = false;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      window.localStorage.setItem('split_steal_muted', muted ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainValue: number = 0.06,
    delay: number = 0,
    endFreq?: number,
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainValue, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playMatchFound(): void {
    this.playTone(392, 0.22, 'triangle', 0.065, 0);
    this.playTone(523.25, 0.34, 'triangle', 0.07, 0.11);
  }

  public playLockMove(): void {
    this.playTone(280, 0.09, 'sine', 0.075, 0, 190);
    this.playTone(560, 0.12, 'triangle', 0.04, 0.05);
  }

  public playChatPing(): void {
    this.playTone(620, 0.08, 'sine', 0.028, 0, 700);
  }

  public playTick(): void {
    this.playTone(880, 0.04, 'square', 0.016, 0);
  }

  public playRevealOutcome(outcome: 'mutual_split' | 'you_stole' | 'you_were_betrayed' | 'mutual_steal' | 'timeout'): void {
    if (outcome === 'mutual_split') {
      // Warm brass triad chord
      this.playTone(293.66, 0.55, 'triangle', 0.055, 0);
      this.playTone(369.99, 0.55, 'triangle', 0.05, 0.08);
      this.playTone(440, 0.7, 'triangle', 0.06, 0.16);
      this.playTone(587.33, 0.8, 'sine', 0.05, 0.24);
    } else if (outcome === 'you_stole') {
      // Sharp gilded conquest motif
      this.playTone(330, 0.22, 'sawtooth', 0.04, 0);
      this.playTone(493.88, 0.45, 'triangle', 0.07, 0.12);
    } else if (outcome === 'you_were_betrayed') {
      // Descending sting
      this.playTone(311.13, 0.28, 'triangle', 0.06, 0, 240);
      this.playTone(207.65, 0.5, 'sawtooth', 0.04, 0.16, 155);
    } else {
      // Hollow mutual loss thud
      this.playTone(150, 0.35, 'triangle', 0.075, 0, 82);
    }
  }
}

export const soundEngine = new SoundEngine();
