// Sparse, strictly event-driven procedural Web Audio SFX.
// Zero background loops, hums, or continuous audio streams.

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private lastCrisisAtMs = 0;

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      try {
        this.ctx = new AC();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private vibrate(ms: number | number[]): void {
    try {
      const active =
        typeof navigator !== 'undefined' &&
        (!('userActivation' in navigator) || navigator.userActivation?.hasBeenActive);
      if (!this.muted && active && typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(ms);
      }
    } catch {
      // Ignore unsupported devices
    }
  }

  private playTone(
    freq: number,
    endFreq: number,
    durationSec: number,
    volume: number,
    type: OscillatorType = 'triangle',
    delaySec = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + durationSec);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  public playPlaceStation(): void {
    this.playTone(210, 110, 0.06, 0.08, 'sine');
    this.playTone(523.25, 523.25, 0.14, 0.06, 'triangle', 0.045);
    this.playTone(659.25, 659.25, 0.18, 0.055, 'triangle', 0.11);
    this.vibrate(14);
  }

  public playUpgrade(): void {
    this.playTone(320, 440, 0.07, 0.055, 'triangle');
    this.vibrate(8);
  }

  public playSurgeStart(): void {
    this.playTone(190, 390, 0.16, 0.055, 'sine');
    this.vibrate(12);
  }

  public playDrone(golden: boolean): void {
    if (golden) {
      this.playTone(659.25, 659.25, 0.16, 0.065, 'sine');
      this.playTone(880, 880, 0.22, 0.06, 'sine', 0.075);
      this.playTone(1046.5, 1046.5, 0.28, 0.05, 'triangle', 0.15);
      this.vibrate([12, 30, 18]);
    } else {
      this.playTone(587.33, 783.99, 0.14, 0.055, 'sine');
      this.vibrate(10);
    }
  }

  public playCrisisAlert(): void {
    const now = Date.now();
    if (now - this.lastCrisisAtMs < 20000) return; // Rate-limited >= 20s
    this.lastCrisisAtMs = now;
    this.playTone(310, 260, 0.16, 0.06, 'triangle');
    this.playTone(255, 220, 0.22, 0.06, 'triangle', 0.22);
    this.vibrate([25, 40, 25]);
  }

  public playLineUpgrade(): void {
    this.playTone(392, 392, 0.08, 0.05, 'triangle');
    this.playTone(523.25, 523.25, 0.09, 0.045, 'triangle', 0.055);
    this.playTone(659.25, 659.25, 0.14, 0.045, 'sine', 0.11);
    this.vibrate(10);
  }

  public playContractClaim(): void {
    this.playTone(523.25, 523.25, 0.12, 0.06, 'sine');
    this.playTone(783.99, 783.99, 0.18, 0.055, 'triangle', 0.08);
    this.vibrate([10, 22, 12]);
  }

  public playCitySwitch(): void {
    this.playTone(240, 480, 0.18, 0.045, 'sine');
    this.vibrate(10);
  }

  public playClick(): void {
    this.playTone(420, 340, 0.04, 0.03, 'sine');
  }
}

export const sfx = new SoundEngine();
