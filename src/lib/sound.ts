import { useSyncExternalStore } from 'react';

const STORAGE_KEY = 'affs.sound.v1';
const listeners = new Set<() => void>();

let enabled = readPreference();
let context: AudioContext | null = null;
let master: GainNode | null = null;

function readPreference(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'on';
  } catch {
    return false;
  }
}

function persistPreference() {
  try {
    localStorage.setItem(STORAGE_KEY, enabled ? 'on' : 'off');
  } catch {
    // Audio is optional; a denied storage write must not break the run.
  }
}

function notify() {
  for (const listener of listeners) listener();
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function isSoundEnabled() {
  return enabled;
}

export function useSoundEnabled() {
  return useSyncExternalStore(subscribe, isSoundEnabled, () => false);
}

export function setSoundEnabled(next: boolean) {
  if (next === enabled) return;
  enabled = next;
  persistPreference();
  notify();
  if (enabled) {
    // The click that enables sound is the user gesture browsers require.
    void play([{ frequency: 523.25, delay: 0, duration: 0.12, gain: 0.16 }, { frequency: 783.99, delay: 0.1, duration: 0.16, gain: 0.14 }]);
  }
}

/** Call from a real user gesture so mobile browsers let later cues through. */
export function unlockAudio() {
  if (!enabled) return;
  void resumeContext();
}

type Wave = 'sine' | 'triangle' | 'square';

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!context) {
    const Ctor =
      window.AudioContext ??
      (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 18;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.18;
    master = context.createGain();
    master.gain.value = 0.85;
    master.connect(compressor).connect(context.destination);
  }
  return context;
}

async function resumeContext(): Promise<AudioContext | null> {
  const ctx = ensureContext();
  if (!ctx) return null;
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return null;
    }
  }
  return ctx;
}

interface ToneSpec {
  frequency: number;
  delay: number;
  duration: number;
  wave?: Wave;
  gain?: number;
}

function scheduleTones(ctx: AudioContext, tones: ToneSpec[]) {
  const now = ctx.currentTime + 0.02;
  for (const spec of tones) {
    const start = now + spec.delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = spec.wave ?? 'sine';
    osc.frequency.setValueAtTime(spec.frequency, start);
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(spec.gain ?? 0.18, start + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + spec.duration);
    osc.connect(amp).connect(master ?? ctx.destination);
    osc.start(start);
    osc.stop(start + spec.duration + 0.04);
  }
}

async function play(tones: ToneSpec[]) {
  if (!enabled) return;
  const ctx = await resumeContext();
  if (!ctx) return;
  scheduleTones(ctx, tones);
}

/** A short two-tick marker that a sprint resolved. */
export function playResolve() {
  void play([
    { frequency: 392, delay: 0, duration: 0.1, wave: 'triangle', gain: 0.2 },
    { frequency: 523.25, delay: 0.075, duration: 0.16, wave: 'triangle', gain: 0.17 },
  ]);
}

/** Escalation. Low, short, and deliberately not dramatic. */
export function playStageUp() {
  void play([
    { frequency: 196, delay: 0, duration: 0.16, wave: 'triangle', gain: 0.22 },
    { frequency: 146.83, delay: 0.1, duration: 0.28, wave: 'triangle', gain: 0.2 },
  ]);
}

/** De-escalation. Slightly brighter, still restrained. */
export function playStageDown() {
  void play([
    { frequency: 293.66, delay: 0, duration: 0.13, gain: 0.17 },
    { frequency: 392, delay: 0.09, duration: 0.18, gain: 0.15 },
  ]);
}

export function playWin() {
  void play(
    [392, 523.25, 659.25, 783.99].map((frequency, index) => ({
      frequency,
      delay: index * 0.1,
      duration: 0.3,
      gain: 0.18,
    })),
  );
}

export function playLose() {
  void play(
    [220, 174.61, 130.81].map((frequency, index) => ({
      frequency,
      delay: index * 0.12,
      duration: 0.28,
      wave: 'triangle' as Wave,
      gain: 0.2,
    })),
  );
}
