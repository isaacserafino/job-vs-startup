import type { RunState, Dataset } from '../domain/types';
import { DEFAULT_DATASET } from '../domain/data.default';
import { jobsSchema, ideasSchema, workHistorySchema } from '../domain/schema';
import { z } from 'zod';

const DATASET_KEY = 'affs.dataset.v1';
const RUN_KEY = 'affs.run.v1';

const datasetSchema = z.object({
  workHistory: workHistorySchema,
  jobs: jobsSchema,
  ideas: ideasSchema,
});

function safeParse<T>(raw: string, schema: z.ZodType<T>): T | null {
  try {
    const parsed = schema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function loadDataset(): Dataset {
  try {
    const raw = localStorage.getItem(DATASET_KEY);
    if (!raw) return DEFAULT_DATASET;
    return safeParse(raw, datasetSchema) ?? DEFAULT_DATASET;
  } catch {
    return DEFAULT_DATASET;
  }
}

export function saveDataset(dataset: Dataset) {
  try {
    localStorage.setItem(DATASET_KEY, JSON.stringify(dataset));
  } catch {
    // Local persistence is optional; the simulation still runs.
  }
}

export function loadRun(): RunState | null {
  try {
    const raw = localStorage.getItem(RUN_KEY);
    if (!raw) return null;
    const run = JSON.parse(raw) as RunState;
    if (run?.version !== 1 || !run.applicant || !run.founder || !Array.isArray(run.events)) return null;
    if (!run.applicant.stance) run.applicant.stance = 'SHIP';
    if (typeof run.momentum !== 'number') run.momentum = 0;
    if (typeof run.bestMomentum !== 'number') run.bestMomentum = 0;
    return run;
  } catch {
    return null;
  }
}

export function saveRun(run: RunState | null) {
  try {
    if (!run) localStorage.removeItem(RUN_KEY);
    else localStorage.setItem(RUN_KEY, JSON.stringify(run));
  } catch {
    // Ignore quota / privacy-mode failures.
  }
}

export function clearRun() {
  try {
    localStorage.removeItem(RUN_KEY);
  } catch {
    // Ignore.
  }
}
