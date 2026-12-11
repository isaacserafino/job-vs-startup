import type { Track, Verdict } from '../domain/types';

/** User-facing names. The engine keeps its stable internal APPLICANT/FOUNDER ids. */
export const TRACK_LABEL: Record<Track, string> = {
  APPLICANT: 'Job',
  FOUNDER: 'Startup',
};

export const TRACK_TITLE: Record<Track, string> = {
  APPLICANT: 'The Job',
  FOUNDER: 'The Startup',
};

export const VERDICT_LABEL: Record<Verdict, string> = {
  APPLICANT_VICTORY_CLEAN: 'JOB · CLEAN',
  APPLICANT_VICTORY_FRICTION: 'JOB · SURVIVED',
  APPLICANT_CONTAINED: 'JOB · CONTAINED',
  APPLICANT_PIP: 'JOB · PIP',
  APPLICANT_FIRED: 'JOB · FIRED',
  APPLICANT_NO_TENURE: 'JOB · NO TENURE',
  FOUNDER_VICTORY: 'STARTUP · WON',
  FOUNDER_GRAVEYARD: 'STARTUP · GRAVEYARD',
};
