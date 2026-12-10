import { useSyncExternalStore } from 'react';

const STORAGE_KEY = 'affs.sound.v1';
const listeners = new Set<() => void>();

let enabled = readPreference();
let context: AudioContext | null = null;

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
    const ctx = ensureContext();
    if (ctx) playEnable(ctx);
  }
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
  }
  if (context.state === 'suspended') void context.resume();
  return context;
}

function tone(
  ctx: AudioContext,
  frequency: number,
  when: number,
  duration: number,
  wave: Wave = 'sine',
  gain = 0.028,
) {
  const start = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(frequency, start);
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(gain, start + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(amp).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.03);
}

function playEnable(ctx: AudioContext) {
  tone(ctx, 523.25, 0, 0.09, 'sine', 0.022);
  tone(ctx, 783.99, 0.075, 0.12, 'sine', 0.018);
}

/** A quiet two-tick marker for a resolved sprint. */
export function playResolve() {
  if (!enabled) return;
  const ctx = ensureContext();
  if (!ctx) return;
  tone(ctx, 196, 0, 0.055, 'triangle', 0.016);
  tone(ctx, 147, 0.055, 0.07, 'triangle', 0.012);
}

/** Escalation. Low, short, and deliberately not dramatic. */
export function playStageUp() {
  if (!enabled) return;
  const ctx = ensureContext();
  if (!ctx) return;
  tone(ctx, 146.83, 0, 0.16, 'triangle', 0.035);
  tone(ctx, 110, 0.1, 0.28, 'triangle', 0.028);
}

/** De-escalation. Slightly brighter, still restrained. */
export function playStageDown() {
  if (!enabled) return;
  const ctx = ensureContext();
  if (!ctx) return;
  tone(ctx, 174.61, 0, 0.12, 'sine', 0.026);
  tone(ctx, 233.08, 0.09, 0.16, 'sine', 0.022);
}

export function playWin() {
  if (!enabled) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const notes = [392, 523.25, 659.25, 783.99];
  notes.forEach((note, index) => tone(ctx, note, index * 0.11, 0.24, 'sine', 0.026));
}

export function playLose() {
  if (!enabled) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const notes = [220, 174.61, 130.81];
  notes.forEach((note, index) => tone(ctx, note, index * 0.13, 0.24, 'triangle', 0.028));
}
