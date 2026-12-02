import type { Dataset, FounderAllocation, Posture, Probing, Track } from './types';
import { simulateRun } from './engine';
import { clamp } from './metrics';

export interface SensitivityCell {
  rowKey: string;
  colKey: string;
  rowLabel: string;
  colLabel: string;
  winRate: number;
  avgStage: number;
  avgSuspicion: number;
  avgUsers: number;
  avgMrr: number;
  avgSprint: number;
  samples: number;
}

export interface SensitivityTrack {
  track: Track;
  rows: Array<{ key: string; label: string }>;
  cols: Array<{ key: string; label: string }>;
  cells: SensitivityCell[];
  best: SensitivityCell;
  worst: SensitivityCell;
  insight: string;
}

export interface Recommendation {
  favored: Track | 'NEUTRAL';
  gap: number;
  title: string;
  body: string;
  applicantBest: SensitivityCell;
  founderBest: SensitivityCell;
}

export interface SensitivityReport {
  applicant: SensitivityTrack;
  founder: SensitivityTrack;
  recommendation: Recommendation;
  runs: number;
}

const POSTURES: Array<{ key: string; label: string; posture: Posture; probing: Probing }> = [
  { key: 'literal-passive', label: 'Literal / Passive', posture: 'LITERAL', probing: 'PASSIVE' },
  { key: 'literal-active', label: 'Literal / Active', posture: 'LITERAL', probing: 'ACTIVE' },
  { key: 'contain-passive', label: 'Containment / Passive', posture: 'CONTAINMENT', probing: 'PASSIVE' },
  { key: 'contain-active', label: 'Containment / Active', posture: 'CONTAINMENT', probing: 'ACTIVE' },
];

const RIGORS = [0, 20, 40, 60, 80, 100];
const DISCOVERY_ALLOCS = [10, 20, 30, 40, 50, 60];

function mean(values: number[]): number {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function buildCell(
  row: { key: string; label: string },
  col: { key: string; label: string },
  metrics: { wins: number[]; stages: number[]; suspicion: number[]; users: number[]; mrr: number[]; sprints: number[] },
): SensitivityCell {
  const samples = metrics.wins.length;
  return {
    rowKey: row.key,
    colKey: col.key,
    rowLabel: row.label,
    colLabel: col.label,
    winRate: samples ? metrics.wins.reduce((sum, value) => sum + value, 0) / samples : 0,
    avgStage: mean(metrics.stages),
    avgSuspicion: mean(metrics.suspicion),
    avgUsers: mean(metrics.users),
    avgMrr: mean(metrics.mrr),
    avgSprint: mean(metrics.sprints),
    samples,
  };
}

function bestCell(cells: SensitivityCell[]): SensitivityCell {
  return [...cells].sort((a, b) => {
    if (b.winRate !== a.winRate) return b.winRate - a.winRate;
    if (b.avgUsers !== a.avgUsers) return b.avgUsers - a.avgUsers;
    if (b.avgMrr !== a.avgMrr) return b.avgMrr - a.avgMrr;
    return a.avgSuspicion - b.avgSuspicion;
  })[0];
}

function worstCell(cells: SensitivityCell[]): SensitivityCell {
  return [...cells].sort((a, b) => a.winRate - b.winRate)[0];
}

function buildApplicantReport(dataset: Dataset, seeds: number[], cellsPerCell: number): SensitivityTrack {
  const rows = RIGORS.map((rigor) => ({ key: String(rigor), label: `${rigor}% filter` }));
  const cols = POSTURES.map((entry) => ({ key: entry.key, label: entry.label }));
  const cells: SensitivityCell[] = [];

  for (const row of rows) {
    const rigor = Number(row.key);
    for (const col of cols) {
      const config = POSTURES.find((entry) => entry.key === col.key)!;
      const metrics = {
        wins: [] as number[],
        stages: [] as number[],
        suspicion: [] as number[],
        users: [] as number[],
        mrr: [] as number[],
        sprints: [] as number[],
      };
      for (let i = 0; i < cellsPerCell; i++) {
        const run = simulateRun(seeds[i % seeds.length] + i, 'APPLICANT', dataset, {
          applicant: { rigor, posture: config.posture, probing: config.probing },
        });
        metrics.wins.push(run.outcome?.win ? 1 : 0);
        metrics.stages.push(run.applicant.stage);
        metrics.suspicion.push(run.applicant.suspicion);
        metrics.users.push(run.founder.users);
        metrics.mrr.push(run.founder.mrr);
        metrics.sprints.push(run.lastResolvedSprint);
      }
      cells.push(buildCell(row, col, metrics));
    }
  }

  const best = bestCell(cells);
  const low = cells.filter((cell) => cell.rowKey === '0');
  const high = cells.filter((cell) => cell.rowKey === '100');
  const lowWin = mean(low.map((cell) => cell.winRate));
  const highWin = mean(high.map((cell) => cell.winRate));
  const postureBest = cols.reduce((winner, col) => {
    const rate = mean(cells.filter((cell) => cell.colKey === col.key).map((cell) => cell.winRate));
    const winnerRate = mean(cells.filter((cell) => cell.colKey === winner.key).map((cell) => cell.winRate));
    return rate > winnerRate ? col : winner;
  }, cols[0]);

  const insight =
    highWin > lowWin + 0.03
      ? `Filtering pays: the top filter band wins ${(highWin * 100).toFixed(0)}% versus ${(lowWin * 100).toFixed(0)}% at zero. Best posture: ${postureBest.label.toLowerCase()}.`
      : lowWin > highWin + 0.03
        ? `Filtering is overpriced in this dataset: zero-filter volume wins ${(lowWin * 100).toFixed(0)}% versus ${(highWin * 100).toFixed(0)}% at maximum. Selection happens after the offer.`
        : `Filter rigor is close to neutral here. The binding constraint is post-hire posture (${postureBest.label.toLowerCase()}).`;

  return {
    track: 'APPLICANT',
    rows,
    cols,
    cells,
    best,
    worst: worstCell(cells),
    insight,
  };
}

function buildFounderReport(dataset: Dataset, seeds: number[], cellsPerCell: number): SensitivityTrack {
  const rows = DISCOVERY_ALLOCS.map((value) => ({ key: String(value), label: `${value}% discovery` }));
  const cols = dataset.ideas.map((idea) => ({ key: idea.idea_id, label: idea.concept_name }));
  const cells: SensitivityCell[] = [];

  for (const row of rows) {
    const discovery = Number(row.key);
    for (const col of cols) {
      const postAllocation: FounderAllocation = {
        core: 100 - discovery - 20,
        onboarding: 20,
        discovery,
        outreach: 0,
      };
      const metrics = {
        wins: [] as number[],
        stages: [] as number[],
        suspicion: [] as number[],
        users: [] as number[],
        mrr: [] as number[],
        sprints: [] as number[],
      };
      for (let i = 0; i < cellsPerCell; i++) {
        const run = simulateRun(seeds[i % seeds.length] + i, 'FOUNDER', dataset, {
          founder: {
            ideaId: col.key,
            preAllocation: { core: 65, onboarding: 20, discovery: 15, outreach: 0 },
            postAllocation,
            launchAt: 60,
          },
        });
        metrics.wins.push(run.outcome?.win ? 1 : 0);
        metrics.stages.push(run.founder.stage);
        metrics.suspicion.push(run.applicant.suspicion);
        metrics.users.push(run.founder.users);
        metrics.mrr.push(run.founder.mrr);
        metrics.sprints.push(run.lastResolvedSprint);
      }
      cells.push(buildCell(row, col, metrics));
    }
  }

  const best = bestCell(cells);
  const low = cells.filter((cell) => cell.rowKey === '10');
  const high = cells.filter((cell) => cell.rowKey === '60');
  const lowWin = mean(low.map((cell) => cell.winRate));
  const highWin = mean(high.map((cell) => cell.winRate));

  const insight =
    highWin > lowWin + 0.05
      ? `Passive discovery is the only lever that compounds: 60% allocation wins ${(highWin * 100).toFixed(0)}% versus ${(lowWin * 100).toFixed(0)}% at 10%. Outreach is not a substitute.`
      : `Even heavy discovery allocation fails at this dataset's quality level. The bottleneck is idea/channel fit, not effort.`;

  return {
    track: 'FOUNDER',
    rows,
    cols,
    cells,
    best,
    worst: worstCell(cells),
    insight,
  };
}

export function computeSensitivity(dataset: Dataset, seedBase = 90421, cellsPerCell = 24): SensitivityReport {
  const seeds = Array.from({ length: 12 }, (_, index) => seedBase + index * 7919);
  const applicant = buildApplicantReport(dataset, seeds, cellsPerCell);
  const founder = buildFounderReport(dataset, seeds, cellsPerCell);
  const gap = founder.best.winRate - applicant.best.winRate;
  const favored: Track | 'NEUTRAL' = gap > 0.04 ? 'FOUNDER' : gap < -0.04 ? 'APPLICANT' : 'NEUTRAL';

  const recommendation: Recommendation = {
    favored,
    gap,
    title:
      favored === 'APPLICANT'
        ? 'The dataset favors the Applicant configuration.'
        : favored === 'FOUNDER'
          ? 'The dataset favors the Founder configuration.'
          : 'Neither track has a structural edge.',
    body:
      favored === 'APPLICANT'
        ? `Best applicant policy wins ${(applicant.best.winRate * 100).toFixed(0)}% of replays; best founder policy wins ${(founder.best.winRate * 100).toFixed(0)}%. The asymmetry is real and it points at employment under a strict filter.`
        : favored === 'FOUNDER'
          ? `Best founder policy wins ${(founder.best.winRate * 100).toFixed(0)}% of replays; best applicant policy wins ${(applicant.best.winRate * 100).toFixed(0)}%. Passive discovery is outperforming organisational survivability in this dataset.`
          : `Both tracks top out near ${(Math.max(applicant.best.winRate, founder.best.winRate) * 100).toFixed(
              0,
            )}%. The decision should default to the lower-variance option: the applicant track, where failure is visible earlier.`,
    applicantBest: applicant.best,
    founderBest: founder.best,
  };

  return {
    applicant,
    founder,
    recommendation,
    runs: (applicant.rows.length * applicant.cols.length + founder.rows.length * founder.cols.length) * cellsPerCell,
  };
}

export function percentileOf(cell: SensitivityCell, track: SensitivityTrack): number {
  const sorted = [...track.cells].map((entry) => entry.winRate).sort((a, b) => a - b);
  const below = sorted.filter((rate) => rate < cell.winRate).length;
  return clamp(below / Math.max(1, sorted.length - 1), 0, 1);
}
