/**
 * Lightweight Web Audio API sound effects engine for X Rate.
 * Zero external audio files, zero network latency, gracefully handles autoplay limits.
 */

const SOUND_PREF_KEY = 'xrate_sound_enabled';

let audioCtx: AudioContext | null = null;
let unlocked = false;

export function isSoundEnabled(): boolean {
  try {
    return localStorage.getItem(SOUND_PREF_KEY) !== '0';
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(SOUND_PREF_KEY, enabled ? '1' : '0');
  } catch {
    // ignore quota errors
  }
}

function ensureContext(allowCreate = false): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!isSoundEnabled()) return null;
  if (!audioCtx && (unlocked || allowCreate)) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    try {
      audioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (audioCtx && audioCtx.state === 'suspended' && (unlocked || allowCreate)) {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function unlockAudioOnFirstGesture(): void {
  if (unlocked || typeof window === 'undefined') return;
  const unlock = () => {
    unlocked = true;
    ensureContext(true);
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock, { passive: true, once: true });
  window.addEventListener('keydown', unlock, { passive: true, once: true });
}

interface ToneStep {
  freq: number;
  endFreq?: number;
  dur: number;
  delay?: number;
  gain?: number;
  type?: OscillatorType;
}

function playSequence(steps: ToneStep[], requireUnlocked = false): void {
  if (requireUnlocked && !unlocked) return;
  const ctx = ensureContext(!requireUnlocked);
  if (!ctx || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  for (const s of steps) {
    try {
      const osc = ctx.createOscillator();
      const vol = ctx.createGain();
      osc.type = s.type ?? 'sine';
      const t0 = now + (s.delay ?? 0);
      osc.frequency.setValueAtTime(s.freq, t0);
      if (s.endFreq && s.endFreq > 0) {
        osc.frequency.exponentialRampToValueAtTime(s.endFreq, t0 + s.dur);
      }
      const peak = Math.min(0.16, s.gain ?? 0.06);
      vol.gain.setValueAtTime(0.0001, t0);
      vol.gain.exponentialRampToValueAtTime(peak, t0 + 0.014);
      vol.gain.exponentialRampToValueAtTime(0.0001, t0 + s.dur);
      osc.connect(vol);
      vol.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + s.dur + 0.02);
    } catch {
      // ignore oscillator edge errors
    }
  }
}

export function playClick(): void {
  playSequence([{ freq: 520, endFreq: 680, dur: 0.055, gain: 0.04, type: 'triangle' }]);
}

export function playBack(): void {
  playSequence([{ freq: 440, endFreq: 310, dur: 0.08, gain: 0.04, type: 'triangle' }]);
}

export function playLike(): void {
  playSequence([
    { freq: 523.25, endFreq: 659.25, dur: 0.09, gain: 0.06, type: 'sine' },
    { freq: 783.99, dur: 0.14, delay: 0.06, gain: 0.055, type: 'triangle' },
  ]);
}

export function playPlay(): void {
  playSequence([
    { freq: 392, dur: 0.08, gain: 0.07, type: 'triangle' },
    { freq: 523.25, dur: 0.09, delay: 0.065, gain: 0.075, type: 'triangle' },
    { freq: 659.25, dur: 0.11, delay: 0.13, gain: 0.08, type: 'triangle' },
    { freq: 783.99, endFreq: 1046.5, dur: 0.18, delay: 0.2, gain: 0.075, type: 'sine' },
  ]);
}

export function playSuccess(): void {
  playSequence([
    { freq: 523.25, dur: 0.1, gain: 0.06, type: 'sine' },
    { freq: 659.25, dur: 0.1, delay: 0.07, gain: 0.06, type: 'sine' },
    { freq: 783.99, dur: 0.18, delay: 0.14, gain: 0.065, type: 'sine' },
  ]);
}

export function playNotify(): void {
  playSequence(
    [
      { freq: 659.25, dur: 0.12, gain: 0.045, type: 'sine' },
      { freq: 880, dur: 0.18, delay: 0.1, gain: 0.04, type: 'sine' },
    ],
    true,
  );
}

export function playBotPop(): void {
  playSequence([{ freq: 360, endFreq: 760, dur: 0.11, gain: 0.07, type: 'sine' }]);
}

export function playBotHi(): void {
  playSequence(
    [
      { freq: 620, endFreq: 860, dur: 0.09, gain: 0.048, type: 'sine' },
      { freq: 780, endFreq: 1120, dur: 0.12, delay: 0.09, gain: 0.048, type: 'sine' },
    ],
    true,
  );
}

export function playBotPeek(): void {
  playSequence(
    [
      { freq: 480, endFreq: 980, dur: 0.12, gain: 0.04, type: 'sine' },
      { freq: 880, endFreq: 660, dur: 0.08, delay: 0.13, gain: 0.032, type: 'triangle' },
    ],
    true,
  );
}

export function playBotGiggle(): void {
  playSequence(
    [
      { freq: 740, endFreq: 920, dur: 0.055, gain: 0.04, type: 'sine' },
      { freq: 820, endFreq: 1040, dur: 0.055, delay: 0.075, gain: 0.04, type: 'sine' },
      { freq: 920, endFreq: 1180, dur: 0.07, delay: 0.15, gain: 0.038, type: 'sine' },
    ],
    true,
  );
}

// ---- Seasonal Ambient Sound Engine (Procedural Web Audio, Zero External Files) ----
export type AmbientSeason = 'none' | 'winter' | 'monsoon' | 'autumn' | 'spring' | 'summer';

interface ActiveAmbience {
  season: AmbientSeason;
  masterGain: GainNode;
  noiseSource?: AudioBufferSourceNode;
  lfoOsc?: OscillatorNode;
  chimeTimer?: number;
}

let activeAmbience: ActiveAmbience | null = null;
let desiredSeason: AmbientSeason = 'none';
let gestureListenerAttached = false;

function createNoiseBuffer(ctx: AudioContext, seconds = 3): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(rate * seconds));
  const buffer = ctx.createBuffer(1, length, rate);
  const data = buffer.getChannelData(0);
  // Soft pink-ish noise so wind & rain feel natural and cozy instead of harsh white hiss
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.950 * b2 + white * 0.048;
    data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.08) * 1.4));
  }
  return buffer;
}

function attachAmbienceUnlockListener(): void {
  if (gestureListenerAttached || typeof window === 'undefined') return;
  gestureListenerAttached = true;
  const resume = () => {
    gestureListenerAttached = false;
    unlocked = true;
    if (desiredSeason !== 'none' && isSoundEnabled() && document.visibilityState === 'visible') {
      startSeasonAmbience(desiredSeason);
    }
  };
  window.addEventListener('pointerdown', resume, { passive: true, once: true });
  window.addEventListener('keydown', resume, { passive: true, once: true });
}

export function stopSeasonAmbience(): void {
  desiredSeason = 'none';
  if (!activeAmbience) return;
  const current = activeAmbience;
  activeAmbience = null;
  if (current.chimeTimer) {
    window.clearInterval(current.chimeTimer);
  }
  try {
    const ctx = audioCtx;
    if (ctx && ctx.state === 'running') {
      const now = ctx.currentTime;
      current.masterGain.gain.cancelScheduledValues(now);
      current.masterGain.gain.setValueAtTime(Math.max(0.0001, current.masterGain.gain.value), now);
      current.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
      window.setTimeout(() => {
        try { current.noiseSource?.stop(); } catch { /* ignore */ }
        try { current.lfoOsc?.stop(); } catch { /* ignore */ }
        try { current.masterGain.disconnect(); } catch { /* ignore */ }
      }, 280);
    } else {
      try { current.noiseSource?.stop(); } catch { /* ignore */ }
      try { current.lfoOsc?.stop(); } catch { /* ignore */ }
      try { current.masterGain.disconnect(); } catch { /* ignore */ }
    }
  } catch {
    // ignore teardown edge errors
  }
}

export function startSeasonAmbience(season: AmbientSeason): void {
  if (typeof window === 'undefined') return;
  desiredSeason = season;

  if (season === 'none' || !isSoundEnabled() || document.visibilityState === 'hidden') {
    if (activeAmbience) {
      const prevDesired = desiredSeason;
      stopSeasonAmbience();
      desiredSeason = prevDesired;
    }
    return;
  }

  if (activeAmbience?.season === season) return;

  // Cleanly stop any previous season first without losing new desiredSeason
  if (activeAmbience) {
    stopSeasonAmbience();
    desiredSeason = season;
  }

  if (!unlocked) {
    attachAmbienceUnlockListener();
    return;
  }

  const ctx = ensureContext(true);
  if (!ctx || ctx.state !== 'running') {
    attachAmbienceUnlockListener();
    return;
  }

  try {
    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.connect(ctx.destination);

    const record: ActiveAmbience = { season, masterGain };

    // Continuous gentle noise bed (breeze / rain)
    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = createNoiseBuffer(ctx, 4);
    noiseSource.loop = true;

    const filter = ctx.createBiquadFilter();
    const lfoOsc = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfoOsc.type = 'sine';

    let targetVol = 0.03;

    if (season === 'winter') {
      // Crisp soft winter wind
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, now);
      filter.Q.setValueAtTime(1.1, now);
      lfoOsc.frequency.setValueAtTime(0.11, now);
      lfoGain.gain.setValueAtTime(140, now);
      targetVol = 0.032;
    } else if (season === 'monsoon') {
      // Cozy gentle rainfall
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1150, now);
      filter.Q.setValueAtTime(0.45, now);
      lfoOsc.frequency.setValueAtTime(0.16, now);
      lfoGain.gain.setValueAtTime(220, now);
      targetVol = 0.055;
    } else if (season === 'autumn') {
      // Soft rustling autumn breeze
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(640, now);
      filter.Q.setValueAtTime(0.9, now);
      lfoOsc.frequency.setValueAtTime(0.18, now);
      lfoGain.gain.setValueAtTime(240, now);
      targetVol = 0.036;
    } else if (season === 'spring') {
      // Calm spring air
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(540, now);
      filter.Q.setValueAtTime(0.6, now);
      lfoOsc.frequency.setValueAtTime(0.13, now);
      lfoGain.gain.setValueAtTime(120, now);
      targetVol = 0.022;
    } else {
      // Warm peaceful summer night air
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(340, now);
      filter.Q.setValueAtTime(0.5, now);
      lfoOsc.frequency.setValueAtTime(0.09, now);
      lfoGain.gain.setValueAtTime(80, now);
      targetVol = 0.02;
    }

    lfoOsc.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    noiseSource.connect(filter);
    filter.connect(masterGain);

    noiseSource.start(now);
    lfoOsc.start(now);
    masterGain.gain.exponentialRampToValueAtTime(targetVol, now + 0.85);

    record.noiseSource = noiseSource;
    record.lfoOsc = lfoOsc;

    // Gentle periodic seasonal accents (never loud or repetitive)
    if (season === 'winter') {
      const notes = [1046.5, 1318.5, 1567.98, 2093.0];
      record.chimeTimer = window.setInterval(() => {
        if (!activeAmbience || activeAmbience.season !== 'winter' || !isSoundEnabled() || document.visibilityState === 'hidden') return;
        const f = notes[Math.floor(Math.random() * notes.length)];
        playSequence([{ freq: f, dur: 0.9, gain: 0.016, type: 'sine' }], true);
      }, 4200);
    } else if (season === 'spring') {
      const notes = [523.25, 587.33, 659.25, 783.99, 880.0];
      record.chimeTimer = window.setInterval(() => {
        if (!activeAmbience || activeAmbience.season !== 'spring' || !isSoundEnabled() || document.visibilityState === 'hidden') return;
        const f = notes[Math.floor(Math.random() * notes.length)];
        playSequence([
          { freq: f, dur: 0.7, gain: 0.02, type: 'sine' },
          { freq: f * 1.25, dur: 0.65, delay: 0.24, gain: 0.015, type: 'sine' },
        ], true);
      }, 3800);
    } else if (season === 'summer') {
      record.chimeTimer = window.setInterval(() => {
        if (!activeAmbience || activeAmbience.season !== 'summer' || !isSoundEnabled() || document.visibilityState === 'hidden') return;
        playSequence([
          { freq: 3900, dur: 0.06, gain: 0.006, type: 'sine' },
          { freq: 4050, dur: 0.06, delay: 0.09, gain: 0.006, type: 'sine' },
          { freq: 3950, dur: 0.06, delay: 0.18, gain: 0.005, type: 'sine' },
        ], true);
      }, 3400);
    }

    activeAmbience = record;
  } catch {
    // Gracefully skip audio on restricted devices
  }
}

