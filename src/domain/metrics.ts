import type {
  Calibration,
  DiscoveryChannel,
  FounderActor,
  FounderAllocation,
  HazardKind,
  JobDescription,
  StartupIdea,
  WorkHistoryEntry,
} from './types';

export const HAZARD_ORDER: HazardKind[] = [
  'STATUS_THREAT',
  'SHADOW_SUPERIOR',
  'LEAD_BAIT_SWITCH',
  'LITERAL_COMPLIANCE_TRAP',
  'BACKCHANNEL_AMBUSH',
];

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function pct(value: number, digits = 0): string {
  return `${(value * 100).toFixed(digits)}%`;
}

export function calibrateWorkHistory(history: WorkHistoryEntry[]): Calibration {
  const counts = Object.fromEntries(HAZARD_ORDER.map((kind) => [kind, 0])) as Record<HazardKind, number>;
  for (const entry of history) {
    for (const trigger of entry.triggers_encountered) {
      counts[trigger] += 1;
    }
  }
  const sampleSize = history.length;
  const hazardShare = Object.fromEntries(
    HAZARD_ORDER.map((kind) => [kind, sampleSize ? counts[kind] / sampleSize : 0]),
  ) as Record<HazardKind, number>;
  const hazardWeights = Object.fromEntries(
    HAZARD_ORDER.map((kind) => [kind, 0.75 + 1.5 * hazardShare[kind]]),
  ) as Record<HazardKind, number>;

  const techFirstShare = sampleSize
    ? history.filter((entry) => entry.tech_first_culture).length / sampleSize
    : 0;

  const sorted = [...HAZARD_ORDER].sort((a, b) => hazardShare[b] - hazardShare[a]);
  const dominant = sorted[0] && hazardShare[sorted[0]] > 0 ? sorted[0] : null;

  const note = dominant
    ? `${Math.round(hazardShare[dominant] * 100)}% of your recorded roles encountered ${dominant.replaceAll('_', ' ').toLowerCase()}. That hazard is weighted up in this run.`
    : 'No historical hazards recorded. The simulation falls back to baseline organisational physics.';

  return { sampleSize, techFirstShare, hazardWeights, hazardShare, dominantHazard: dominant, note };
}

const CHANNEL_BASE: Record<DiscoveryChannel, number> = {
  APP_STORE_SEARCH: 0.9,
  WEB_SEO_UTILITY: 0.88,
  IDE_PLATFORM_PLUGIN: 0.93,
  STANDALONE_WEB_APP: 0.55,
};

export function channelFit(idea: StartupIdea): number {
  return (
    CHANNEL_BASE[idea.primary_discovery_channel] *
    (0.55 + 0.45 * idea.target_problem_clarity) *
    (0.7 + 0.3 * idea.self_serve_onboarding_fit)
  );
}

const CHANNEL_VOLATILITY: Record<DiscoveryChannel, { min: number; max: number; label: string }> = {
  APP_STORE_SEARCH: { min: 0.55, max: 1.55, label: 'High' },
  WEB_SEO_UTILITY: { min: 0.7, max: 1.35, label: 'Moderate' },
  IDE_PLATFORM_PLUGIN: { min: 0.75, max: 1.3, label: 'Contained' },
  STANDALONE_WEB_APP: { min: 0.6, max: 1.45, label: 'High' },
};

export function marketVolatility(idea: StartupIdea): { min: number; max: number; label: string } {
  return CHANNEL_VOLATILITY[idea.primary_discovery_channel];
}

export function ideaArpu(idea: StartupIdea): number {
  return idea.revenue_per_user ?? 8;
}

export function ideaScore(idea: StartupIdea): number {
  // A rough "structural fit" score, used only for AI drafting and UI hints.
  return (
    idea.target_problem_clarity * 0.3 +
    idea.self_serve_onboarding_fit * 0.28 +
    (1 - idea.persuasion_dependency_score) * 0.27 +
    channelFit(idea) * 0.15
  );
}

export function jobCleanliness(job: JobDescription): number {
  return clamp01(
    0.55 * job.tech_vs_bureaucracy_ratio +
      0.2 * (1 - job.soft_skill_keyword_density) +
      0.15 * (1 - job.fake_peer_risk_score) +
      (job.lead_bait_switch_flag ? 0 : 0.1) +
      (job.is_remote ? 0.02 : 0) -
      0.02,
  );
}

export function jobRisk(job: JobDescription): number {
  return clamp01(
    0.05 +
      0.5 * (1 - job.tech_vs_bureaucracy_ratio) +
      0.28 * job.soft_skill_keyword_density +
      0.22 * job.fake_peer_risk_score +
      (job.lead_bait_switch_flag ? 0.12 : 0) +
      (job.soft_skill_keyword_density > 0.85 ? 0.05 : 0),
  );
}

export type RiskBand = 'LOW' | 'GUARDED' | 'ELEVATED' | 'HOSTILE';

export function riskBand(risk: number): RiskBand {
  if (risk < 0.22) return 'LOW';
  if (risk < 0.42) return 'GUARDED';
  if (risk < 0.65) return 'ELEVATED';
  return 'HOSTILE';
}

export function companySizeLabel(size: number): string {
  if (size < 25) return 'Micro';
  if (size < 150) return 'Seed / small';
  if (size < 1000) return 'Mid-market';
  if (size < 5000) return 'Large';
  return 'Enterprise';
}

export function founderQuality(actor: FounderActor): number {
  return clamp01(0.6 + 0.24 * (Math.min(100, actor.build) / 100) + 0.16 * (actor.onboarding / 100));
}

export function effectiveOnboarding(actor: FounderActor): number {
  return 0.45 + 0.55 * (actor.onboarding / 100);
}

export function normalizeAllocation(input: FounderAllocation): FounderAllocation {
  const safe = {
    core: Math.max(0, Number.isFinite(input.core) ? input.core : 0),
    onboarding: Math.max(0, Number.isFinite(input.onboarding) ? input.onboarding : 0),
    discovery: Math.max(0, Number.isFinite(input.discovery) ? input.discovery : 0),
    outreach: Math.max(0, Number.isFinite(input.outreach) ? input.outreach : 0),
  };
  const total = safe.core + safe.onboarding + safe.discovery + safe.outreach;
  if (total <= 0) return { core: 40, onboarding: 20, discovery: 30, outreach: 10 };
  const scale = 100 / total;
  const rounded = {
    core: Math.round(safe.core * scale),
    onboarding: Math.round(safe.onboarding * scale),
    discovery: Math.round(safe.discovery * scale),
    outreach: Math.round(safe.outreach * scale),
  };
  const drift = 100 - (rounded.core + rounded.onboarding + rounded.discovery + rounded.outreach);
  rounded.discovery += drift;
  return rounded;
}

/** Redistributes one allocation bucket while keeping the total at 100. */
export function setAllocationBucket(
  allocation: FounderAllocation,
  key: keyof FounderAllocation,
  rawValue: number,
): FounderAllocation {
  const value = Math.round(clamp(rawValue, 0, 100));
  const others = (Object.keys(allocation) as Array<keyof FounderAllocation>).filter((k) => k !== key);
  const otherTotal = others.reduce((sum, k) => sum + allocation[k], 0);
  const remaining = 100 - value;
  const next: FounderAllocation = { ...allocation, [key]: value };

  if (remaining === 0) {
    for (const k of others) next[k] = 0;
    return next;
  }
  if (otherTotal <= 0) {
    const each = Math.floor(remaining / others.length);
    for (const k of others) next[k] = each;
    next[others[0]] += remaining - each * others.length;
    return next;
  }

  let assigned = 0;
  for (const k of others) {
    const proportional = Math.floor((allocation[k] / otherTotal) * remaining);
    next[k] = proportional;
    assigned += proportional;
  }
  next[others[0]] += remaining - assigned;
  return next;
}

export function arpuForIdea(ideas: StartupIdea[], ideaId: string | null): number {
  const idea = ideas.find((candidate) => candidate.idea_id === ideaId);
  return idea ? ideaArpu(idea) : 8;
}

export function ordinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}
