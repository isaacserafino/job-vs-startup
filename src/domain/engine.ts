import type {
  ApplicantActor,
  ApplicantStance,
  Calibration,
  ContractBaseline,
  Dataset,
  FounderActor,
  FounderAllocation,
  HazardKind,
  JobDescription,
  Posture,
  Probing,
  RunConfig,
  RunOutcome,
  RunState,
  SimEvent,
  SprintContract,
  SprintContractKind,
  StartupIdea,
  TimelinePoint,
  Track,
} from './types';
import {
  FOUNDER_MRR_GOAL,
  FOUNDER_USER_GOAL,
  MIN_TENURE_SPRINTS,
  PIP_LENGTH,
  TOTAL_SPRINTS,
} from './types';
import { streamRng, type RNG } from './rng';
import {
  calibrateWorkHistory,
  channelFit,
  clamp,
  effectiveOnboarding,
  founderQuality,
  HAZARD_ORDER,
  ideaArpu,
  ideaScore,
  jobCleanliness,
  jobRisk,
  marketVolatility,
  riskBand,
  round1,
  setAllocationBucket,
} from './metrics';
import {
  applicantStageCopy,
  contractCopy,
  founderStageCopy,
  ghostCopy,
  growthCopy,
  hazardCopy,
  hostileCopy,
  launchCopy,
  lipServiceCopy,
  momentumCopy,
  offerAcceptedCopy,
  partnerCopy,
  postMortemCopy,
  reorgCopy,
  resignationCopy,
  searchCopy,
} from './narrative';

export interface EngineOptions {
  quiet?: boolean;
}

export type PlayerAction =
  | { type: 'rigor'; value: number }
  | { type: 'probing'; value: Probing }
  | { type: 'posture'; value: Posture }
  | { type: 'stance'; value: ApplicantStance }
  | { type: 'allocation'; key: keyof FounderAllocation; value: number }
  | { type: 'allocationPreset'; value: FounderAllocation }
  | { type: 'acceptOffer'; jobId: string }
  | { type: 'resign' }
  | { type: 'selectIdea'; ideaId: string }
  | { type: 'launch' }
  | { type: 'recruitPartner' };

const OPPOSITE: Record<Track, Track> = { APPLICANT: 'FOUNDER', FOUNDER: 'APPLICANT' };

interface StanceModifier {
  /** Multiplier on the chance any incident happens this sprint. */
  hazardChance: number;
  /** Multiplier on the severity of incidents that do happen. */
  hazardScale: number;
  /** Delivery capital gained or lost by spending the sprint this way. */
  deliveryGain: number;
  /** Multiplier on suspicion gained from hazards. */
  suspicionScale: number;
  /** Multiplier on status-threat hazard weight. */
  statusThreat: number;
  /** Multiplier on literal-trap and backchannel hazard weights. */
  trap: number;
}

const STANCE_MODIFIERS: Record<ApplicantStance, StanceModifier> = {
  SHIP: {
    hazardChance: 1,
    hazardScale: 1,
    deliveryGain: 0,
    suspicionScale: 1,
    statusThreat: 1,
    trap: 1,
  },
  MANAGE_UP: {
    hazardChance: 0.94,
    hazardScale: 0.95,
    deliveryGain: 0,
    suspicionScale: 0.82,
    statusThreat: 1.3,
    trap: 1.05,
  },
  LAY_LOW: {
    hazardChance: 0.64,
    hazardScale: 0.9,
    deliveryGain: -3.5,
    suspicionScale: 1,
    statusThreat: 1.15,
    trap: 1,
  },
  DOCUMENT: {
    hazardChance: 1.04,
    hazardScale: 1,
    deliveryGain: 1.5,
    suspicionScale: 1,
    statusThreat: 1,
    trap: 0.45,
  },
};

function stanceOf(actor: ApplicantActor): ApplicantStance {
  return actor.stance ?? 'SHIP';
}

/** Sensible autopilot focus for the current role. Not optimal, just coherent. */
export function suggestedStance(actor: ApplicantActor, job: JobDescription | null): ApplicantStance {
  if (!job) return stanceOf(actor);
  if (actor.stage >= 3 || actor.suspicion >= 72) return 'LAY_LOW';
  if (actor.delivery < 28) return 'SHIP';
  if (job.lead_bait_switch_flag || job.soft_skill_keyword_density >= 0.72) return 'DOCUMENT';
  if (actor.suspicion >= 46) return 'MANAGE_UP';
  return 'SHIP';
}


type Emit = (event: Omit<SimEvent, 'id'>) => void;

function freshApplicant(): ApplicantActor {
  return {
    kind: 'APPLICANT',
    stage: 0,
    suspicion: 0,
    delivery: 15,
    jobId: null,
    employedSprints: 0,
    searchSprints: 0,
    offers: [],
    rigor: 55,
    probing: 'PASSIVE',
    posture: 'LITERAL',
    stance: 'SHIP',
    hazardCounts: {
      STATUS_THREAT: 0,
      SHADOW_SUPERIOR: 0,
      LEAD_BAIT_SWITCH: 0,
      LITERAL_COMPLIANCE_TRAP: 0,
      BACKCHANNEL_AMBUSH: 0,
    },
    stageSprints: 0,
    pipSprintsLeft: null,
    recoveryStreak: 0,
    fired: false,
    lastNote: 'Unemployed. Interviewing is the easy part.',
  };
}

function freshFounder(): FounderActor {
  return {
    kind: 'FOUNDER',
    ideaId: null,
    build: 0,
    onboarding: 0,
    quality: 0.6,
    audience: 0,
    discoveryStock: 0,
    users: 0,
    mrr: 0,
    totalUsersEver: 0,
    marketLuck: 1,
    hype: 0,
    launched: false,
    launchSprint: null,
    sprintsSinceLaunch: 0,
    alloc: { core: 55, onboarding: 20, discovery: 20, outreach: 5 },
    partner: { status: 'NONE', sprintsLeft: 0 },
    partnerOfferUsed: false,
    equityLost: 0,
    stage: 0,
    voidSprints: 0,
    lastGrowth: 0,
    lastNote: 'No product selected. The market has not rejected anything yet.',
  };
}

function makeRivalDoctrine(seed: number, rivalTrack: Track, dataset: Dataset): RunState['rivalDoctrine'] {
  const rng = streamRng(seed, 0, 'rival-doctrine');
  const rigor = Math.round(rng.range(35, 72) / 5) * 5;
  const posture: Posture = rng.chance(0.72) ? 'CONTAINMENT' : 'LITERAL';
  const probing: Probing = rng.chance(0.6) ? 'PASSIVE' : 'ACTIVE';

  const ranked = [...dataset.ideas].sort((a, b) => ideaScore(b) - ideaScore(a));
  const founderIdeaId = ranked.length ? rng.chance(0.72) ? ranked[0].idea_id : ranked[Math.min(1, ranked.length - 1)].idea_id : null;
  const launchAt = Math.round(rng.range(55, 80) / 5) * 5;
  const discovery = [50, 60, 70][rng.int(0, 2)];
  const founderPostAllocation: FounderAllocation = {
    core: 12,
    onboarding: 18,
    discovery,
    outreach: 100 - 12 - 18 - discovery,
  };

  const note =
    rivalTrack === 'APPLICANT'
      ? `Filter at ${rigor}%, ${posture === 'CONTAINMENT' ? 'defensive containment' : 'literal execution'}, ${probing === 'ACTIVE' ? 'active clarification' : 'passive compliance'}. A competent, not optimal, operator.`
      : `Builds first, then routes ${discovery}% into passive discovery. Launch threshold ${launchAt}. No outreach theatre.`;

  return {
    applicantRigor: rigor,
    applicantPosture: posture,
    applicantProbing: probing,
    founderIdeaId,
    founderLaunchAt: launchAt,
    founderPostAllocation,
    note,
  };
}

function eligibleJobs(dataset: Dataset, rigor: number): JobDescription[] {
  const ranked = [...dataset.jobs].sort((a, b) => {
    const delta = jobCleanliness(b) - jobCleanliness(a);
    return delta !== 0 ? delta : a.jd_id.localeCompare(b.jd_id);
  });
  const keep = Math.max(1, Math.round(ranked.length * (1 - 0.9 * (rigor / 100))));
  return ranked.slice(0, keep);
}

function offersFor(dataset: Dataset, rigor: number, rng: RNG): string[] {
  // A high-rigor pipeline is narrower and less reliable. Some sprints produce
  // nothing at all; that is the hidden cost of selectivity.
  const pipelineChance = 0.92 - 0.7 * (rigor / 100);
  if (!rng.chance(pipelineChance)) return [];
  const pool = eligibleJobs(dataset, rigor);
  const count = clamp(1 + Math.round((1 - rigor / 100) * 4), 1, pool.length);

  // Unfiltered job boards over-represent high-volume, high-bureaucracy roles.
  // A wide net is not a neutral sample of the market.
  const remaining = [...pool];
  const picked: string[] = [];
  while (picked.length < count && remaining.length) {
    const job = rng.weighted(
      remaining.map((candidate) => ({
        item: candidate,
        weight: 1 + 2.5 * (1 - jobCleanliness(candidate)) + (candidate.company_size > 1000 ? 0.4 : 0),
      })),
    );
    picked.push(job.jd_id);
    remaining.splice(remaining.indexOf(job), 1);
  }
  return picked;
}

/* ------------------------------------------------------------------------- */
/* Sprint contracts                                                           */
/* ------------------------------------------------------------------------- */

export const MOMENTUM_MILESTONES = [3, 6, 9] as const;

const REWARD_LABEL: Record<SprintContract['reward']['stat'], string> = {
  suspicion: 'suspicion',
  delivery: 'delivery',
  build: 'build',
  onboarding: 'activation',
  hype: 'hype',
  discoveryStock: 'discovery',
};

function hazardTotal(actor: ApplicantActor): number {
  return Object.values(actor.hazardCounts).reduce((sum, value) => sum + value, 0);
}

function baselineFor(state: RunState): ContractBaseline {
  const applicant = state.applicant;
  const founder = state.founder;
  return {
    suspicion: applicant.suspicion,
    delivery: applicant.delivery,
    stage: applicant.stage,
    hazards: hazardTotal(applicant),
    build: founder.build,
    onboarding: founder.onboarding,
    users: founder.users,
    offers: applicant.offers.length,
  };
}

function contractReward(kind: SprintContractKind): SprintContract['reward'] {
  switch (kind) {
    case 'LAND_OFFER':
      return { stat: 'delivery', amount: 3 };
    case 'SCOUT':
      return { stat: 'delivery', amount: 2 };
    case 'HOLD_LINE':
      return { stat: 'delivery', amount: 2 };
    case 'QUIET':
      return { stat: 'delivery', amount: 2 };
    case 'DELIVER':
      return { stat: 'suspicion', amount: -1 };
    case 'KEEP_STAGE':
      return { stat: 'delivery', amount: 2 };
    case 'PICK_PROJECT':
      return { stat: 'build', amount: 1 };
    case 'BUILD':
      return { stat: 'onboarding', amount: 1 };
    case 'PREPARE':
      return { stat: 'build', amount: 1 };
    case 'LAUNCH':
      return { stat: 'onboarding', amount: 1 };
    case 'GROW':
      return { stat: 'hype', amount: 1 };
    case 'MILESTONE':
      return { stat: 'hype', amount: 2 };
    case 'ACTIVATE':
      return { stat: 'onboarding', amount: 1 };
  }
}

function rewardLabel(reward: SprintContract['reward']): string {
  const sign = reward.amount > 0 ? '+' : '−';
  return `${sign}${Math.abs(reward.amount)} ${REWARD_LABEL[reward.stat]}`;
}

function makeContract(
  state: RunState,
  kind: SprintContractKind,
  label: string,
  detail: string,
  target = 0,
): SprintContract {
  const reward = contractReward(kind);
  return {
    kind,
    track: state.config.playerTrack,
    label,
    detail,
    target,
    reward,
    rewardLabel: rewardLabel(reward),
    baseline: baselineFor(state),
  };
}

function nextMilestone(users: number): number {
  const thresholds = [10, 25, 50, 100, 150, 200, 300, 400, 500];
  return thresholds.find((value) => value > users) ?? Math.ceil((users + 50) / 50) * 50;
}

function roundedTarget(current: number, step: number): number {
  return Math.min(100, Math.ceil((current + step) / 5) * 5);
}

/** The active objective for the sprint about to be played. Pure and deterministic. */
export function contractFor(state: RunState): SprintContract | null {
  if (state.outcome) return null;
  const rng = streamRng(state.config.seed, state.sprint, 'contract');

  if (state.config.playerTrack === 'APPLICANT') {
    const actor = state.applicant;
    if (!actor.jobId) {
      if (actor.offers.length > 0) {
        return makeContract(
          state,
          'LAND_OFFER',
          'Land one offer',
          'Accept an offer before you resolve this sprint.',
        );
      }
      return makeContract(
        state,
        'SCOUT',
        'Refill the pipeline',
        'Widen the filter if it is empty. Finish the sprint with at least one live offer.',
      );
    }

    const urgent = actor.stage >= 2 || actor.suspicion >= 50;
    const lowDelivery = actor.delivery < 35;
    const canDeliver = actor.delivery <= 92;
    const basePool: SprintContractKind[] = urgent
      ? ['HOLD_LINE', 'HOLD_LINE', 'QUIET', 'KEEP_STAGE']
      : lowDelivery
        ? ['DELIVER', 'DELIVER', 'QUIET', 'HOLD_LINE']
        : actor.stage > 0
          ? ['DELIVER', 'QUIET', 'HOLD_LINE', 'KEEP_STAGE']
          : ['DELIVER', 'QUIET', 'HOLD_LINE'];
    const pool = basePool.filter((kind) => kind !== 'DELIVER' || canDeliver);
    const kind = rng.pick(pool);

    if (kind === 'HOLD_LINE') {
      return makeContract(state, kind, 'Hold the line', 'Finish with suspicion no higher than it is now.');
    }
    if (kind === 'QUIET') {
      return makeContract(state, kind, 'No incidents', 'Finish the sprint with zero new hazards on record.');
    }
    if (kind === 'KEEP_STAGE') {
      return makeContract(state, kind, 'Do not escalate', 'End the sprint at your current stage or lower.');
    }
    return makeContract(state, kind, 'Ship something real', 'Raise delivery by at least 8 this sprint.');
  }

  const actor = state.founder;
  if (!actor.ideaId) {
    return makeContract(
      state,
      'PICK_PROJECT',
      'Pick a project',
      'Choose a wedge before the market chooses for you.',
    );
  }

  if (!actor.launched) {
    if (actor.build >= 90) {
      return makeContract(
        state,
        'LAUNCH',
        'Launch this sprint',
        'The build is ready. The market will not get readier.',
      );
    }
    if (actor.build >= 50 && rng.chance(0.6)) {
      return makeContract(
        state,
        'LAUNCH',
        'Launch this sprint',
        'The build is ready. The market will not get readier.',
      );
    }
    if (actor.onboarding < 85 && rng.chance(0.35)) {
      const target = roundedTarget(actor.onboarding, 25);
      return makeContract(
        state,
        'PREPARE',
        `Reach ${target}% activation`,
        'Make onboarding self-serve before the launch does the introductions.',
        target,
      );
    }
    const target = roundedTarget(actor.build, 30);
    return makeContract(
      state,
      'BUILD',
      `Reach ${target}% build`,
      'Move the product closer to launchable.',
      target,
    );
  }

  const pool: SprintContractKind[] =
    actor.onboarding < 65
      ? ['GROW', 'MILESTONE', 'ACTIVATE', 'GROW']
      : ['GROW', 'MILESTONE', 'GROW', 'MILESTONE'];
  const kind = rng.pick(pool);

  if (kind === 'ACTIVATE') {
    const target = roundedTarget(actor.onboarding, 5);
    return makeContract(
      state,
      kind,
      `Reach ${target}% activation`,
      'Lift onboarding before churn notices the gap.',
      target,
    );
  }
  if (kind === 'MILESTONE') {
    const target = nextMilestone(actor.users);
    return makeContract(
      state,
      kind,
      `Reach ${target} users`,
      'Push the graph past the next visible line.',
      target,
    );
  }
  return makeContract(state, kind, 'Grow the user base', 'Finish the sprint with net-positive users.');
}

/** Whether the active contract cleared, evaluated against its sprint-start baseline. */
export function contractMet(contract: SprintContract, after: RunState): boolean {
  const base = contract.baseline;
  switch (contract.kind) {
    case 'LAND_OFFER':
      return after.applicant.jobId !== null;
    case 'SCOUT':
      return after.applicant.offers.length > 0;
    case 'PICK_PROJECT':
      return after.founder.ideaId !== null;
    case 'LAUNCH':
      return after.founder.launched;
    case 'HOLD_LINE':
      return after.applicant.suspicion <= base.suspicion + 0.01;
    case 'QUIET':
      return hazardTotal(after.applicant) === base.hazards;
    case 'DELIVER':
      return after.applicant.delivery - base.delivery >= 7.99;
    case 'KEEP_STAGE':
      return after.applicant.stage <= base.stage;
    case 'BUILD':
      return after.founder.build >= contract.target;
    case 'PREPARE':
    case 'ACTIVATE':
      return after.founder.onboarding >= contract.target;
    case 'GROW':
      return after.founder.users > base.users + 0.5;
    case 'MILESTONE':
      return after.founder.users >= contract.target;
  }
  return false;
}

function applyContractReward(state: RunState, contract: SprintContract) {
  const { stat, amount } = contract.reward;

  if (contract.track === 'APPLICANT') {
    const actor = state.applicant;
    switch (stat) {
      case 'suspicion':
        actor.suspicion = clamp(actor.suspicion + amount, 0, 100);
        break;
      case 'delivery':
        actor.delivery = clamp(actor.delivery + amount, 0, 100);
        break;
      case 'build':
      case 'onboarding':
      case 'hype':
      case 'discoveryStock':
        break;
    }
    return;
  }

  const actor = state.founder;
  switch (stat) {
    case 'build':
      actor.build = clamp(actor.build + amount, 0, 100);
      break;
    case 'onboarding':
      actor.onboarding = clamp(actor.onboarding + amount, 0, 100);
      break;
    case 'hype':
      actor.hype = clamp(actor.hype + amount, 0, 100);
      break;
    case 'discoveryStock':
      actor.discoveryStock = clamp(actor.discoveryStock + amount, 0, 100);
      break;
    case 'suspicion':
    case 'delivery':
      break;
  }
}

function applyMomentumBonus(state: RunState, track: Track) {
  if (track === 'APPLICANT') {
    state.applicant.suspicion = clamp(state.applicant.suspicion - 1, 0, 100);
    state.applicant.delivery = clamp(state.applicant.delivery + 1, 0, 100);
    return;
  }
  state.founder.onboarding = clamp(state.founder.onboarding + 1, 0, 100);
  state.founder.hype = clamp(state.founder.hype + 1, 0, 100);
}

function emitStage(emit: Emit, sprint: number, actor: 'player' | 'rival', stage: number, direction: 'up' | 'down') {
  const copy = applicantStageCopy(stage, direction);
  emit({
    sprint,
    actor,
    kind: 'stage',
    tone: direction === 'up' ? (stage >= 3 ? 'bad' : 'warn') : 'good',
    title: `${copy.title} · Stage ${stage}`,
    body: copy.body,
    tags: ['employee', `stage-${stage}`],
  });
}

function hazardMultipliers(
  kind: HazardKind,
  posture: Posture,
  probing: Probing,
  delivery: number,
): number {
  const postureMap: Record<Posture, Record<HazardKind, number>> = {
    LITERAL: {
      STATUS_THREAT: 1.2,
      SHADOW_SUPERIOR: 1.0,
      LEAD_BAIT_SWITCH: 1.15,
      LITERAL_COMPLIANCE_TRAP: 1.35,
      BACKCHANNEL_AMBUSH: 1.0,
    },
    CONTAINMENT: {
      STATUS_THREAT: 0.85,
      SHADOW_SUPERIOR: 0.9,
      LEAD_BAIT_SWITCH: 0.8,
      LITERAL_COMPLIANCE_TRAP: 0.85,
      BACKCHANNEL_AMBUSH: 1.1,
    },
  };
  const probingMap: Record<Probing, Record<HazardKind, number>> = {
    PASSIVE: {
      STATUS_THREAT: 1.0,
      SHADOW_SUPERIOR: 1.1,
      LEAD_BAIT_SWITCH: 1.1,
      LITERAL_COMPLIANCE_TRAP: 1.15,
      BACKCHANNEL_AMBUSH: 0.9,
    },
    ACTIVE: {
      STATUS_THREAT: 1.05,
      SHADOW_SUPERIOR: 0.6,
      LEAD_BAIT_SWITCH: 0.65,
      LITERAL_COMPLIANCE_TRAP: 0.8,
      BACKCHANNEL_AMBUSH: 1.5,
    },
  };
  const deliveryFactor = 1.15 - (clamp(delivery, 0, 100) / 100) * 0.3;
  return postureMap[posture][kind] * probingMap[probing][kind] * deliveryFactor;
}

function hazardWeightsFor(
  job: JobDescription,
  actor: ApplicantActor,
  calibration: Calibration,
): Array<{ item: HazardKind; weight: number }> {
  const soft = job.soft_skill_keyword_density;
  const bureaucracy = 1 - job.tech_vs_bureaucracy_ratio;
  const fake = job.fake_peer_risk_score;
  const lead = job.lead_bait_switch_flag;

  const raw: Record<HazardKind, number> = {
    STATUS_THREAT: 1 + 2.2 * soft + 1.4 * bureaucracy + (actor.delivery > 60 ? 0.8 : 0),
    SHADOW_SUPERIOR: 0.5 + 2.4 * fake + 0.8 * soft,
    LEAD_BAIT_SWITCH: (lead ? 3.2 : 0.25) + 1.2 * soft,
    LITERAL_COMPLIANCE_TRAP: 0.8 + 1.8 * soft + 0.8 * bureaucracy,
    BACKCHANNEL_AMBUSH: 0.4 + 2.0 * soft + 1.6 * fake + (actor.probing === 'ACTIVE' ? 1.2 : 0),
  };
  const stance = STANCE_MODIFIERS[stanceOf(actor)];
  raw.STATUS_THREAT *= stance.statusThreat;
  raw.LITERAL_COMPLIANCE_TRAP *= stance.trap;
  raw.BACKCHANNEL_AMBUSH *= stance.trap;

  return HAZARD_ORDER.map((kind) => ({
    item: kind,
    weight: raw[kind] * calibration.hazardWeights[kind],
  }));
}

interface ApplicantStepResult {
  fired: boolean;
  delta: number;
}

function stepApplicant(
  actor: ApplicantActor,
  job: JobDescription | null,
  calibration: Calibration,
  rng: RNG,
  sprint: number,
  actorId: 'player' | 'rival',
  emit: Emit,
  quiet: boolean,
): ApplicantStepResult {
  if (!job) {
    actor.searchSprints += 1;
    if (!quiet) {
      const copy = searchCopy(rng, actor.offers.length);
      emit({
        sprint,
        actor: actorId,
        kind: 'search',
        tone: 'neutral',
        title: copy.title,
        body: copy.body,
        tags: ['search'],
      });
    }
    actor.lastNote = 'Still searching. The filter is doing something, possibly its job.';
    return { fired: false, delta: 0 };
  }

  actor.employedSprints += 1;
  const stance = STANCE_MODIFIERS[stanceOf(actor)];
  const risk = jobRisk(job);
  const riskP = clamp((0.55 + 0.4 * risk + actor.stage * 0.03) * stance.hazardChance, 0, 0.95);
  const secondP = clamp((0.08 + 0.25 * risk + actor.stage * 0.02) * stance.hazardChance, 0, 0.6);
  const thirdP = clamp((0.02 + 0.1 * risk) * stance.hazardChance, 0, 0.3);
  const hazardCount = (rng.chance(riskP) ? 1 : 0) + (rng.chance(secondP) ? 1 : 0) + (rng.chance(thirdP) ? 1 : 0);

  let gained = 0;
  for (let i = 0; i < hazardCount; i++) {
    const kind = rng.weighted(hazardWeightsFor(job, actor, calibration));
    const severity = rng.range(0.65, 1.45);
    const base = 6 + 15 * risk;
    const delta = base * severity * hazardMultipliers(kind, actor.posture, actor.probing, actor.delivery) * stance.hazardScale;
    gained += delta;
    actor.hazardCounts[kind] += 1;
    if (!quiet) {
      const copy = hazardCopy(kind, rng, job);
      emit({
        sprint,
        actor: actorId,
        kind: 'hazard',
        tone: kind === 'LITERAL_COMPLIANCE_TRAP' || kind === 'BACKCHANNEL_AMBUSH' ? 'bad' : 'warn',
        title: copy.title,
        body: copy.body,
        tags: ['employee', kind],
      });
    }
  }

  gained *= stance.suspicionScale;

  // Organisational weather: reorgs, skip-level changes, and budget panics do
  // not check whether you personally shipped clean code.
  const shockChance = 0.035 + 0.06 * (1 - job.tech_vs_bureaucracy_ratio);
  if (rng.chance(shockChance)) {
    const shock = (8 + 12 * (1 - job.tech_vs_bureaucracy_ratio)) * rng.range(0.7, 1.3);
    gained += shock;
    if (!quiet) {
      const copy = reorgCopy(rng);
      emit({
        sprint,
        actor: actorId,
        kind: 'hazard',
        tone: 'warn',
        title: copy.title,
        body: copy.body,
        tags: ['employee', 'reorg'],
      });
    }
  }

  const decay =
    2.2 + 3.2 * job.tech_vs_bureaucracy_ratio + (actor.posture === 'LITERAL' ? 0.3 : 0.9) + actor.delivery * 0.012;
  const net = gained - decay;
  actor.suspicion = clamp(actor.suspicion + net, 0, 100);
  actor.delivery = clamp(
    actor.delivery +
      (actor.posture === 'LITERAL' ? 9.5 : 3.5) * (1 - actor.stage * 0.06) +
      stance.deliveryGain,
    0,
    100,
  );

  const before = actor.stage;
  const derived = actor.suspicion >= 100 ? 4 : actor.suspicion >= 72 ? 3 : actor.suspicion >= 46 ? 2 : actor.suspicion >= 22 ? 1 : 0;
  let emittedStage: number | null = null;

  if (derived > actor.stage) {
    actor.stage = Math.min(actor.stage + 1, derived);
    if (actor.stage === 3) actor.pipSprintsLeft = PIP_LENGTH;
    if (!quiet) {
      emitStage(emit, sprint, actorId, actor.stage, 'up');
      emittedStage = actor.stage;
    }
  } else if (actor.stage === 3) {
    if (actor.suspicion >= 100) {
      actor.stage = 4;
    } else if (actor.pipSprintsLeft !== null) {
      actor.pipSprintsLeft -= 1;
      if (actor.pipSprintsLeft <= 0) {
        if (actor.suspicion < 45) {
          actor.stage = 2;
          actor.pipSprintsLeft = null;
          if (!quiet) emitStage(emit, sprint, actorId, 2, 'down');
        } else {
          actor.stage = 4;
        }
      }
    }
  } else if (actor.stage === 2 && actor.suspicion < 34) {
    actor.suspicion = Math.max(actor.suspicion, 24);
    actor.stage = 1;
    if (!quiet) emitStage(emit, sprint, actorId, 1, 'down');
  } else if (actor.stage === 1 && actor.suspicion < 14) {
    actor.stage = 0;
    if (!quiet) emitStage(emit, sprint, actorId, 0, 'down');
  }

  if (actor.stage === 4 || actor.suspicion >= 100) {
    actor.stage = 4;
    actor.fired = true;
    if (!quiet && emittedStage !== 4) emitStage(emit, sprint, actorId, 4, 'up');
  }

  if (actor.stage === before) actor.stageSprints += 1;
  else actor.stageSprints = 0;

  actor.lastNote =
    hazardCount === 0
      ? 'A quiet sprint. Suspicion cooled; nobody wrote anything down.'
      : `${hazardCount} hazard${hazardCount > 1 ? 's' : ''} registered. Suspicion moved ${net >= 0 ? '+' : ''}${round1(net)}.`;

  return { fired: actor.fired, delta: net };
}

interface FounderStepResult {
  justLaunched: boolean;
  acquired: number;
  churned: number;
}

function stepFounder(
  actor: FounderActor,
  idea: StartupIdea,
  sprint: number,
  actorId: 'player' | 'rival',
  rng: RNG,
  emit: Emit,
  quiet: boolean,
  requestLaunch: boolean,
): FounderStepResult {
  const result: FounderStepResult = { justLaunched: false, acquired: 0, churned: 0 };
  const fit = channelFit(idea);
  const alloc = actor.alloc;

  if (!actor.launched) {
    actor.build = clamp(actor.build + alloc.core * 0.62 + alloc.onboarding * 0.08, 0, 100);
    actor.onboarding = clamp(actor.onboarding + alloc.onboarding * 0.9 + alloc.core * 0.08, 0, 100);
    actor.audience = clamp(actor.audience + alloc.discovery * 0.32 * fit, 0, 100);
    actor.hype = clamp(actor.hype + alloc.outreach * 0.5 * (1 - idea.persuasion_dependency_score * 0.4), 0, 100);
    actor.quality = founderQuality(actor);

    if (alloc.outreach >= 15 && !quiet && rng.chance(0.55)) {
      const copy = lipServiceCopy(rng, idea);
      emit({
        sprint,
        actor: actorId,
        kind: 'market',
        tone: 'neutral',
        title: copy.title,
        body: copy.body,
        tags: ['founder', 'hype'],
      });
    }

    if (requestLaunch && actor.build >= 50) {
      actor.launched = true;
      actor.launchSprint = sprint;
      actor.sprintsSinceLaunch = 0;
      const initial = actor.audience * 0.45 + actor.hype * 0.12;
      actor.users = Math.round(initial);
      actor.totalUsersEver = actor.users;
      actor.mrr = Math.round(actor.users * ideaArpu(idea));
      actor.stage = actor.users > 0 ? 1 : 2;
      result.justLaunched = true;
      if (!quiet) {
        const copy = launchCopy(rng);
        emit({
          sprint,
          actor: actorId,
          kind: 'launch',
          tone: 'warn',
          title: copy.title,
          body: copy.body,
          tags: ['founder', 'launch'],
        });
      }
    }
    actor.lastNote = actor.launched
      ? 'Launched. The passive channel now has to justify itself.'
      : `Build ${Math.round(actor.build)}%. ${
          actor.build >= 50 ? 'Launch is available; more build buys quality.' : 'Shipping is not the bottleneck yet.'
        }`;
    return result;
  }

  actor.sprintsSinceLaunch += 1;
  actor.build = clamp(actor.build + alloc.core * 0.05, 0, 100);

  // Post-launch, quality and activation are maintained assets, not one-time
  // build outputs. Starve them and churn does the rest.
  const coreUpkeep = 22;
    actor.quality = clamp(actor.quality + (alloc.core - coreUpkeep) * 0.002, 0.35, 1);
  actor.onboarding = clamp(actor.onboarding + (alloc.onboarding - 15) * 0.12, 0, 100);

  const fitNow = fit;
  actor.discoveryStock = clamp(
    actor.discoveryStock + (alloc.discovery / 100) * fitNow * 3.0 - 0.35,
    0,
    100,
  );
  const stockFactor = 0.55 + (0.65 * Math.min(actor.discoveryStock, 80)) / 80;
  const onboardingEff = effectiveOnboarding(actor);
  const partnerPenalty = actor.partner.status === 'ACTIVE' ? 0.75 : 1;
  const discoveryAlloc = alloc.discovery * partnerPenalty;

  const power =
    Math.pow(discoveryAlloc / 100, 1.35) *
    50 *
    Math.pow(fitNow, 1.3) *
    onboardingEff *
    Math.pow(actor.quality, 1.5) *
    stockFactor *
    actor.marketLuck;

  const volatility = marketVolatility(idea);
  const marketNoise = rng.range(volatility.min, volatility.max);
  const acquired = power * (1 - actor.users / 550) * marketNoise;
  const outreachAcquired = alloc.outreach * 0.03 * (1 - idea.persuasion_dependency_score);
  const churnRate = 0.035 + 0.15 * (1 - actor.quality) + 0.05 * (1 - onboardingEff);
  const churned = actor.users * churnRate;

  const before = actor.users;
  actor.users = Math.max(0, actor.users + acquired + outreachAcquired - churned);
  actor.totalUsersEver = Math.max(actor.totalUsersEver, actor.users);
  actor.mrr = Math.round(actor.users * ideaArpu(idea));
  actor.lastGrowth = acquired + outreachAcquired;
  result.acquired = acquired + outreachAcquired;
  result.churned = churned;

  if (actor.hype > 0) actor.hype = clamp(actor.hype - 7, 0, 100);
  if (alloc.outreach >= 12) {
    actor.hype = clamp(actor.hype + alloc.outreach * 0.18, 0, 100);
  }

  if (actor.users < 10) actor.voidSprints += 1;
  else actor.voidSprints = 0;

  if (actor.partner.status === 'ACTIVE') {
    actor.partner.sprintsLeft -= 1;
    if (!quiet && rng.chance(0.45)) {
      const copy = ghostCopy(rng);
      emit({
        sprint,
        actor: actorId,
        kind: 'partner',
        tone: 'bad',
        title: copy.title,
        body: copy.body,
        tags: ['founder', 'partner'],
      });
    }
    if (actor.partner.sprintsLeft <= 0) {
      actor.partner = { status: 'GHOSTED', sprintsLeft: 0 };
      actor.hype = clamp(actor.hype + 6, 0, 100);
      if (!quiet) {
        const copy = ghostCopy(rng);
        emit({
          sprint,
          actor: actorId,
          kind: 'partner',
          tone: 'bad',
          title: 'Co-founder has left the timezone',
          body: `${copy.body} Your equity is gone; their Notion page remains.`,
          tags: ['founder', 'partner'],
        });
      }
    }
  }

  const beforeStage = actor.stage;
  if (actor.partner.status === 'ACTIVE') actor.stage = 3;
  else if (actor.users < 15 && actor.sprintsSinceLaunch >= 2) actor.stage = 2;
  else actor.stage = 1;
  if (beforeStage !== actor.stage && !quiet) {
    const copy = founderStageCopy(actor.stage, rng);
    emit({
      sprint,
      actor: actorId,
      kind: 'stage',
      tone: actor.stage >= 3 ? 'bad' : actor.stage === 2 ? 'warn' : 'neutral',
      title: `${copy.title} · Stage ${actor.stage}`,
      body: copy.body,
      tags: ['founder', `stage-${actor.stage}`],
    });
  }

  if (!quiet && actor.users < 20 && rng.chance(0.5)) {
    const copy = hostileCopy(rng);
    emit({
      sprint,
      actor: actorId,
      kind: 'market',
      tone: 'warn',
      title: copy.title,
      body: copy.body,
      tags: ['founder', 'market'],
    });
  }

  const milestones = [10, 25, 50, 100];
  const crossed = milestones.find((m) => before < m && actor.users >= m);
  if (crossed && !quiet) {
    const copy = growthCopy(rng, actor.users, actor.mrr);
    emit({
      sprint,
      actor: actorId,
      kind: 'growth',
      tone: 'good',
      title: `${crossed} users · ${copy.title}`,
      body: copy.body,
      tags: ['founder', 'growth'],
    });
  }

  actor.lastNote =
    actor.users < 10
      ? 'The void persists. The product is stable; the market is elsewhere.'
      : `${Math.round(actor.users)} active users. ${result.acquired >= result.churned ? 'Net positive' : 'Churn outrunning acquisition'}.`;

  return result;
}

function snapshot(sprint: number, applicant: ApplicantActor, founder: FounderActor): TimelinePoint {
  return {
    sprint,
    applicant: {
      suspicion: round1(applicant.suspicion),
      stage: applicant.stage,
      employed: applicant.jobId !== null,
      delivery: round1(applicant.delivery),
    },
    founder: {
      users: Math.round(founder.users),
      mrr: Math.round(founder.mrr),
      stage: founder.stage,
      launched: founder.launched,
      build: round1(founder.build),
      hype: round1(founder.hype),
    },
  };
}

function applicantOutcome(actor: ApplicantActor, sprint: number): RunOutcome | null {
  const finish = sprint >= TOTAL_SPRINTS;
  const fired = actor.fired || actor.stage >= 4;
  if (!finish && !fired) return null;

  if (fired) {
    return {
      kind: 'APPLICANT_FIRED',
      win: false,
      grade: 'F',
      title: 'FIRED.',
      headline: 'Zero defects. Zero allies.',
      detail: `Managed out in sprint ${sprint} at suspicion ${Math.round(actor.suspicion)}. The systems were stable. The social interface was not.`,
      sprint,
      playerTrack: 'APPLICANT',
    };
  }

  const enoughTenure = actor.employedSprints >= MIN_TENURE_SPRINTS;
  if (!enoughTenure || actor.jobId === null) {
    return {
      kind: 'APPLICANT_NO_TENURE',
      win: false,
      grade: actor.stage <= 1 ? 'D' : 'F',
      title: 'STILL SEARCHING.',
      headline: 'The clock beat the filter.',
      detail: `You reached sprint ${TOTAL_SPRINTS} with ${actor.employedSprints} employed sprints (minimum ${MIN_TENURE_SPRINTS}). Structural caution is still a way to lose.`,
      sprint,
      playerTrack: 'APPLICANT',
    };
  }

  if (actor.stage <= 1) {
    const clean = actor.stage === 0;
    return {
      kind: clean ? 'APPLICANT_VICTORY_CLEAN' : 'APPLICANT_VICTORY_FRICTION',
      win: true,
      grade: clean ? 'S' : 'A',
      title: clean ? 'SURVIVED, CLEAN.' : 'SURVIVED, WITH FRICTION.',
      headline: clean ? 'One year. Stage zero. No notes.' : 'One year. Irritation on record. Salary also on record.',
      detail: clean
        ? 'A full year at Stage 0 or better. You found an organization where the org chart and the power structure were the same document.'
        : 'You reached sprint 26 at Stage 1. Coworkers are vaguely annoyed; nobody has escalated. This is the realistic win condition.',
      sprint,
      playerTrack: 'APPLICANT',
    };
  }

  if (actor.stage === 2) {
    return {
      kind: 'APPLICANT_CONTAINED',
      win: false,
      grade: 'C',
      title: 'CONTAINED.',
      headline: 'Not fired. Not promoted. Not fine.',
      detail:
        'Sprint 26 arrived while you were under managerial intervention. The code shipped; the narrative did not. This is survival with the scope removed.',
      sprint,
      playerTrack: 'APPLICANT',
    };
  }

  return {
    kind: 'APPLICANT_PIP',
    win: false,
    grade: 'D',
    title: 'ON THE CLOCK.',
    headline: 'The PIP outlasted the year.',
    detail:
      'You reached the end of the simulation inside a performance improvement plan. Technically employed. Structurally gone.',
    sprint,
    playerTrack: 'APPLICANT',
  };
}

function founderOutcome(actor: FounderActor, sprint: number, idea: StartupIdea | undefined): RunOutcome | null {
  const won = actor.users > FOUNDER_USER_GOAL && actor.mrr > FOUNDER_MRR_GOAL;
  if (won) {
    const strong = actor.users >= 200 && actor.mrr >= 2500;
    return {
      kind: 'FOUNDER_VICTORY',
      win: true,
      grade: strong ? 'S' : 'A',
      title: 'TRACTION.',
      headline: 'The passive channel worked. Nobody was pitched.',
      detail: `${Math.round(actor.users)} active users and $${Math.round(
        actor.mrr,
      )} MRR by sprint ${sprint}, with ${idea?.concept_name ?? 'the product'} found through search rather than persuasion. This is the narrow door.`,
      sprint,
      playerTrack: 'FOUNDER',
    };
  }
  if (sprint < TOTAL_SPRINTS) return null;

  return {
    kind: 'FOUNDER_GRAVEYARD',
    win: false,
    grade: actor.users < 25 ? 'F' : 'D',
    title: 'GRAVEYARD.',
    headline: 'A working product. No market.',
    detail: `${Math.round(actor.users)} active users and $${Math.round(actor.mrr)} MRR at sprint ${TOTAL_SPRINTS}. The code is clean. The market never arrived. Post-mortem correspondence is inbound.`,
    sprint,
    playerTrack: 'FOUNDER',
  };
}

export function createRun(config: RunConfig, dataset: Dataset): RunState {
  const seed = Number.isFinite(config.seed) ? Math.abs(Math.trunc(config.seed)) : 1;
  const rivalTrack = OPPOSITE[config.playerTrack];
  const rivalDoctrine = makeRivalDoctrine(seed, rivalTrack, dataset);
  const applicant = freshApplicant();
  const founder = freshFounder();
  founder.marketLuck = round1(streamRng(seed, 0, 'market-luck').range(0.78, 1.22));
  const events: SimEvent[] = [];

  if (config.playerTrack === 'FOUNDER') {
    founder.ideaId = null;
  } else {
    applicant.rigor = 55;
  }

  if (rivalTrack === 'APPLICANT') {
    applicant.rigor = rivalDoctrine.applicantRigor;
    applicant.posture = rivalDoctrine.applicantPosture;
    applicant.probing = rivalDoctrine.applicantProbing;
  } else {
    founder.ideaId = rivalDoctrine.founderIdeaId;
    founder.alloc = { core: 60, onboarding: 20, discovery: 15, outreach: 5 };
  }

  const offerRng = streamRng(seed, 1, config.playerTrack === 'APPLICANT' ? 'offers-player' : 'offers-rival');
  applicant.offers = offersFor(dataset, applicant.rigor, offerRng);

  const initialTimeline = snapshot(0, applicant, founder);

  const state: RunState = {
    version: 1,
    config: { seed, playerTrack: config.playerTrack },
    sprint: 1,
    applicant,
    founder,
    events,
    timeline: [initialTimeline],
    outcome: null,
    rivalDoctrine,
    startedAt: Date.now(),
    lastResolvedSprint: 0,
    momentum: 0,
    bestMomentum: 0,
    contract: null,
  };

  state.contract = contractFor(state);

  const copy =
    config.playerTrack === 'APPLICANT'
      ? {
          title: 'Job track opened',
          body: 'You have a clean resume and a solved technical interview. The simulation begins after the offer. The hazards are organizational.',
        }
      : {
          title: 'Startup track opened',
          body: 'You can ship the product. Distribution is the unsolved problem. Choose a build; the market will not choose you.',
        };

  events.push({
    id: '0-system',
    sprint: 0,
    actor: 'world',
    kind: 'system',
    tone: 'neutral',
    title: copy.title,
    body: copy.body,
    tags: ['system'],
  });

  return state;
}

function pushEvent(state: RunState, event: SimEvent) {
  state.events.push(event);
}

function canAct(state: RunState): boolean {
  return state.outcome === null;
}

export function applyPlayerAction(state: RunState, action: PlayerAction, dataset: Dataset): RunState {
  if (!canAct(state)) return state;
  const next: RunState = {
    ...state,
    applicant: { ...state.applicant, hazardCounts: { ...state.applicant.hazardCounts } },
    founder: {
      ...state.founder,
      alloc: { ...state.founder.alloc },
      partner: { ...state.founder.partner },
    },
    events: [...state.events],
  };

  if (state.config.playerTrack === 'APPLICANT') {
    const actor = next.applicant;
    switch (action.type) {
      case 'rigor':
        actor.rigor = Math.round(clamp(action.value, 0, 100));
        if (!actor.jobId) {
          actor.offers = offersFor(
            dataset,
            actor.rigor,
            streamRng(next.config.seed, next.sprint, 'offers-player'),
          );
        }
        return next;
      case 'probing':
        actor.probing = action.value;
        return next;
      case 'posture':
        actor.posture = action.value;
        return next;
      case 'stance':
        actor.stance = action.value;
        return next;
      case 'acceptOffer': {
        if (actor.jobId || !actor.offers.includes(action.jobId)) return state;
        const job = dataset.jobs.find((candidate) => candidate.jd_id === action.jobId);
        if (!job) return state;
        actor.jobId = job.jd_id;
        actor.offers = [];
        actor.stance = 'SHIP';
        actor.lastNote = `Employed at ${job.company_name ?? 'the company'}. Choose how to spend the next sprint.`;
        pushEvent(next, {
          id: `${next.sprint}-accept`,
          sprint: next.sprint,
          actor: 'player',
          kind: 'search',
          tone: 'good',
          title: `Offer accepted: ${job.title}`,
          body: offerAcceptedCopy(job).body,
          tags: ['employee', 'search', job.jd_id],
        });
        return next;
      }
      case 'resign': {
        if (!actor.jobId) return state;
        actor.jobId = null;
        actor.offers = offersFor(
          dataset,
          actor.rigor,
          streamRng(next.config.seed, next.sprint, `offers-after-resign-${next.sprint}`),
        );
        actor.stage = 0;
        actor.suspicion = 8;
        actor.delivery = 0;
        actor.stance = 'SHIP';
        actor.pipSprintsLeft = null;
        actor.stageSprints = 0;
        actor.lastNote = 'Voluntarily unemployed. The filter is back in charge.';
        next.contract = contractFor(next);
        const copy = resignationCopy(streamRng(next.config.seed, next.sprint, 'resign-copy'));
        pushEvent(next, {
          id: `${next.sprint}-resign`,
          sprint: next.sprint,
          actor: 'player',
          kind: 'search',
          tone: 'warn',
          title: copy.title,
          body: copy.body,
          tags: ['employee', 'search', 'resign'],
        });
        return next;
      }
      default:
        return state;
    }
  }

  const actor = next.founder;
  switch (action.type) {
    case 'allocation':
      actor.alloc = setAllocationBucket(actor.alloc, action.key, action.value);
      return next;
    case 'allocationPreset':
      actor.alloc = { ...action.value };
      return next;
    case 'selectIdea': {
      if (actor.launched || actor.build > 0) return state;
      const idea = dataset.ideas.find((candidate) => candidate.idea_id === action.ideaId);
      if (!idea) return state;
      actor.ideaId = idea.idea_id;
      actor.lastNote = `${idea.concept_name} selected. The build begins; the discovery channel is ${idea.primary_discovery_channel.replaceAll('_', ' ').toLowerCase()}.`;
      pushEvent(next, {
        id: `${next.sprint}-idea`,
        sprint: next.sprint,
        actor: 'player',
        kind: 'system',
        tone: 'neutral',
        title: `Project selected: ${idea.concept_name}`,
        body: idea.blurb ?? 'A product with a searchable problem statement. Distribution has not been solved by the selection.',
        tags: ['founder', 'idea'],
      });
      return next;
    }
    case 'launch': {
      if (actor.launched || actor.build < 50) return state;
      actor.launched = true;
      actor.launchSprint = next.sprint;
      actor.sprintsSinceLaunch = 0;
      const idea = dataset.ideas.find((candidate) => candidate.idea_id === actor.ideaId);
      const initial = actor.audience * 0.45 + actor.hype * 0.12;
      actor.users = Math.round(initial);
      actor.totalUsersEver = actor.users;
      actor.mrr = Math.round(actor.users * (idea ? ideaArpu(idea) : 8));
      actor.stage = actor.users > 0 ? 1 : 2;
      actor.lastNote = 'Launched. Passive discovery is now the only honest metric.';
      pushEvent(next, {
        id: `${next.sprint}-launch`,
        sprint: next.sprint,
        actor: 'player',
        kind: 'launch',
        tone: 'warn',
        title: 'Launch command issued',
        body: 'The product is live. The deployment succeeded, which was never the question.',
        tags: ['founder', 'launch'],
      });
      return next;
    }
    case 'recruitPartner': {
      if (!actor.launched || actor.partnerOfferUsed) return state;
      actor.partnerOfferUsed = true;
      actor.partner = { status: 'ACTIVE', sprintsLeft: 4 };
      actor.equityLost = 15;
      actor.partner.status = 'ACTIVE';
      actor.lastNote = 'A growth partner has joined. Equity has left. Growth has not arrived.';
      const copy = partnerCopy(streamRng(next.config.seed, next.sprint, 'partner-copy'));
      pushEvent(next, {
        id: `${next.sprint}-partner`,
        sprint: next.sprint,
        actor: 'player',
        kind: 'partner',
        tone: 'bad',
        title: copy.title,
        body: copy.body,
        tags: ['founder', 'partner'],
      });
      return next;
    }
    default:
      return state;
  }
}

export function canResolve(state: RunState): { ok: boolean; reason?: string } {
  if (state.outcome) return { ok: false, reason: 'The run has ended.' };
  if (state.sprint > TOTAL_SPRINTS) return { ok: false, reason: 'The time-box has expired.' };
  if (state.config.playerTrack === 'FOUNDER' && !state.founder.ideaId) {
    return { ok: false, reason: 'Select a project before advancing the sprint.' };
  }
  return { ok: true };
}

export function resolveSprint(state: RunState, dataset: Dataset, options: EngineOptions = {}): RunState {
  if (!canResolve(state).ok) return state;
  const quiet = options.quiet ?? false;
  const sprint = state.sprint;
  const rng = streamRng(state.config.seed, sprint, 'resolve');

  const next: RunState = {
    ...state,
    applicant: { ...state.applicant, hazardCounts: { ...state.applicant.hazardCounts } },
    founder: {
      ...state.founder,
      alloc: { ...state.founder.alloc },
      partner: { ...state.founder.partner },
    },
    events: [...state.events],
    timeline: [...state.timeline],
  };

  let seq = 0;
  const emit: Emit = (event) => {
    if (quiet) return;
    seq += 1;
    next.events.push({ ...event, id: `${sprint}-${event.actor}-${seq}` });
  };

  const calibration = calibrateWorkHistory(dataset.workHistory);
  const playerTrack = next.config.playerTrack;
  const contract = state.contract ?? contractFor(state);
  let rivalLaunchRequested = false;

  // --- Rival policy -------------------------------------------------------
  // When the player is the founder, the applicant is the rival and accepts
  // offers automatically. When the player is the applicant, their offers are
  // theirs to accept (or ignore) via the UI.
  if (playerTrack === 'FOUNDER') {
    const rivalPolicy = streamRng(next.config.seed, sprint, 'rival-applicant-policy');
    if (!next.applicant.jobId && next.applicant.offers.length && rivalPolicy.chance(0.94)) {
      const best = [...next.applicant.offers]
        .map((id) => dataset.jobs.find((job) => job.jd_id === id))
        .filter((job): job is JobDescription => Boolean(job))
        .sort((a, b) => jobCleanliness(b) - jobCleanliness(a))[0];
      if (best) {
        next.applicant.jobId = best.jd_id;
        next.applicant.offers = [];
        next.applicant.lastNote = `Employed at ${best.company_name ?? 'the company'}.`;
      }
    }
  }

  if (playerTrack === 'APPLICANT') {
    const plan = next.rivalDoctrine;
    if (!next.founder.launched) {
      next.founder.alloc =
        next.founder.build < 40
          ? { core: 65, onboarding: 18, discovery: 12, outreach: 5 }
          : { core: 25, onboarding: 25, discovery: 45, outreach: 5 };
      rivalLaunchRequested = next.founder.build >= plan.founderLaunchAt;
    } else {
      next.founder.alloc = { ...plan.founderPostAllocation };
      rivalLaunchRequested = false;
    }
  }

  // --- Applicant step -----------------------------------------------------
  const applicantJob = next.applicant.jobId
    ? dataset.jobs.find((job) => job.jd_id === next.applicant.jobId) ?? null
    : null;

  stepApplicant(
    next.applicant,
    applicantJob,
    calibration,
    rng,
    sprint,
    playerTrack === 'APPLICANT' ? 'player' : 'rival',
    emit,
    quiet,
  );

  // --- Founder step -------------------------------------------------------
  const founderIdea = next.founder.ideaId
    ? dataset.ideas.find((idea) => idea.idea_id === next.founder.ideaId)
    : undefined;

  if (founderIdea) {
    stepFounder(
      next.founder,
      founderIdea,
      sprint,
      playerTrack === 'FOUNDER' ? 'player' : 'rival',
      rng,
      emit,
      quiet,
      playerTrack === 'APPLICANT' ? rivalLaunchRequested : false,
    );
  }

  // --- Sprint contract ----------------------------------------------------
  // Contracts are evaluated against their sprint-start baseline, then the
  // reward lands before the snapshot so the report shows the real end state.
  const met = contract ? contractMet(contract, next) : false;
  const priorMomentum = state.momentum ?? 0;
  next.momentum = met ? priorMomentum + 1 : 0;
  next.bestMomentum = Math.max(state.bestMomentum ?? 0, next.momentum);

  if (met && contract) {
    applyContractReward(next, contract);
  }
  if (met && (MOMENTUM_MILESTONES as readonly number[]).includes(next.momentum)) {
    applyMomentumBonus(next, playerTrack);
  }

  if (!quiet && contract) {
    const copy = contractCopy(playerTrack, met, contract.rewardLabel, next.momentum, rng);
    emit({
      sprint,
      actor: 'player',
      kind: 'contract',
      tone: met ? 'good' : 'warn',
      title: copy.title,
      body: copy.body,
      tags: ['contract', contract.kind.toLowerCase().replaceAll('_', '-')],
    });
    if (met && (MOMENTUM_MILESTONES as readonly number[]).includes(next.momentum)) {
      const momentum = momentumCopy(playerTrack, next.momentum, rng);
      emit({
        sprint,
        actor: 'player',
        kind: 'contract',
        tone: 'good',
        title: momentum.title,
        body: momentum.body,
        tags: ['contract', 'momentum'],
      });
    }
  }

  next.lastResolvedSprint = sprint;
  next.timeline.push(snapshot(sprint, next.applicant, next.founder));

  const outcome =
    playerTrack === 'APPLICANT'
      ? applicantOutcome(next.applicant, sprint)
      : founderOutcome(next.founder, sprint, founderIdea);

  if (outcome) {
    next.outcome = outcome;
    next.contract = null;
    next.events.push({
      id: `${sprint}-outcome`,
      sprint,
      actor: 'player',
      kind: 'outcome',
      tone: outcome.win ? 'good' : 'bad',
      title: outcome.title,
      body: outcome.detail,
      tags: ['outcome'],
    });
    if (playerTrack === 'FOUNDER' && !outcome.win) {
      const copy = postMortemCopy(rng);
      next.events.push({
        id: `${sprint}-postmortem`,
        sprint,
        actor: 'world',
        kind: 'market',
        tone: 'warn',
        title: 'Inbox: post-mortem revisionism',
        body: copy.body,
        tags: ['founder', 'market', 'postmortem'],
      });
    }
    return next;
  }

  next.sprint = sprint + 1;
  if (next.sprint <= TOTAL_SPRINTS) {
    const playerOfferRng = streamRng(next.config.seed, next.sprint, 'offers-player');
    const rivalOfferRng = streamRng(next.config.seed, next.sprint, 'offers-rival');

    if (playerTrack === 'APPLICANT') {
      if (!next.applicant.jobId) next.applicant.offers = offersFor(dataset, next.applicant.rigor, playerOfferRng);
    } else if (!next.applicant.jobId) {
      next.applicant.offers = offersFor(dataset, next.applicant.rigor, rivalOfferRng);
    }
  }

  next.contract = next.sprint <= TOTAL_SPRINTS ? contractFor(next) : null;

  return next;
}

export interface ApplicantPreview {
  employed: boolean;
  job: JobDescription | null;
  risk: number;
  band: string;
  hazardChance: number;
  decay: number;
  offered: number;
  eligible: number;
  projectedStage: number;
  stance: ApplicantStance;
  deliveryDrift: number;
  suspicionScale: number;
  hazardScale: number;
}

export function previewApplicant(state: RunState, dataset: Dataset): ApplicantPreview {
  const actor = state.applicant;
  const job = actor.jobId ? dataset.jobs.find((candidate) => candidate.jd_id === actor.jobId) ?? null : null;
  const stance = stanceOf(actor);
  if (!job) {
    return {
      employed: false,
      job: null,
      risk: 0,
      band: 'NONE',
      hazardChance: 0,
      decay: 0,
      offered: actor.offers.length,
      eligible: eligibleJobs(dataset, actor.rigor).length,
      projectedStage: actor.stage,
      stance,
      deliveryDrift: 0,
      suspicionScale: 1,
      hazardScale: 1,
    };
  }
  const risk = jobRisk(job);
  const modifiers = STANCE_MODIFIERS[stance];
  const baseHazard = 0.55 + 0.4 * risk + actor.stage * 0.03;
  const hazardChance = clamp(baseHazard * modifiers.hazardChance, 0, 0.97);
  const decay =
    2.2 + 3.2 * job.tech_vs_bureaucracy_ratio + (actor.posture === 'LITERAL' ? 0.3 : 0.9) + actor.delivery * 0.012;
  const deliveryDrift =
    (actor.posture === 'LITERAL' ? 9.5 : 3.5) * (1 - actor.stage * 0.06) + modifiers.deliveryGain;
  return {
    employed: true,
    job,
    risk,
    band: riskBand(risk),
    hazardChance,
    decay,
    offered: 0,
    eligible: eligibleJobs(dataset, actor.rigor).length,
    projectedStage: actor.stage,
    stance,
    deliveryDrift,
    suspicionScale: modifiers.suspicionScale,
    hazardScale: modifiers.hazardScale,
  };
}

export interface FounderPreview {
  power: number;
  churnRate: number;
  projectedUsers: number;
  projectedMrr: number;
  effectiveOnboarding: number;
  stockFactor: number;
  quality: number;
  launched: boolean;
}

export function previewFounder(state: RunState, dataset: Dataset): FounderPreview {
  const actor = state.founder;
  const idea = actor.ideaId ? dataset.ideas.find((candidate) => candidate.idea_id === actor.ideaId) : undefined;
  if (!actor.launched || !idea) {
    return {
      power: 0,
      churnRate: 0,
      projectedUsers: actor.users,
      projectedMrr: actor.mrr,
      effectiveOnboarding: effectiveOnboarding(actor),
      stockFactor: 0,
      quality: actor.quality,
      launched: actor.launched,
    };
  }
  const fit = channelFit(idea);
  const stockFactor = 0.55 + (0.65 * Math.min(actor.discoveryStock, 80)) / 80;
  const onboardingEff = effectiveOnboarding(actor);
  const partnerPenalty = actor.partner.status === 'ACTIVE' ? 0.75 : 1;
  const power =
    Math.pow((actor.alloc.discovery * partnerPenalty) / 100, 1.35) *
    50 *
    Math.pow(fit, 1.3) *
    onboardingEff *
    Math.pow(actor.quality, 1.5) *
    stockFactor *
    actor.marketLuck;
  const acquired = power * (1 - actor.users / 550);
  const outreach = actor.alloc.outreach * 0.03 * (1 - idea.persuasion_dependency_score);
  const churnRate = 0.035 + 0.15 * (1 - actor.quality) + 0.05 * (1 - onboardingEff);
  const users = Math.max(0, actor.users + acquired + outreach - actor.users * churnRate);
  return {
    power,
    churnRate,
    projectedUsers: Math.round(users),
    projectedMrr: Math.round(users * ideaArpu(idea)),
    effectiveOnboarding: onboardingEff,
    stockFactor,
    quality: actor.quality,
    launched: actor.launched,
  };
}

function autoPlayerChoice(state: RunState, dataset: Dataset): RunState {
  let next = state;
  if (state.config.playerTrack === 'FOUNDER') {
    if (!next.founder.ideaId) {
      const ranked = [...dataset.ideas].sort((a, b) => ideaScore(b) - ideaScore(a));
      if (ranked[0]) next = applyPlayerAction(next, { type: 'selectIdea', ideaId: ranked[0].idea_id }, dataset);
    }
    if (next.founder.launched) {
      if (next.founder.alloc.discovery < 45) {
        next = applyPlayerAction(
          next,
          { type: 'allocationPreset', value: { core: 12, onboarding: 18, discovery: 60, outreach: 10 } },
          dataset,
        );
      }
    } else if (next.founder.build >= 55) {
      next = applyPlayerAction(next, { type: 'launch' }, dataset);
    }
  } else if (!next.applicant.jobId && next.applicant.offers.length) {
    const best = [...next.applicant.offers]
      .map((id) => dataset.jobs.find((job) => job.jd_id === id))
      .filter((job): job is JobDescription => Boolean(job))
      .sort((a, b) => jobCleanliness(b) - jobCleanliness(a))[0];
    if (best) next = applyPlayerAction(next, { type: 'acceptOffer', jobId: best.jd_id }, dataset);
  } else if (next.applicant.jobId) {
    const job = dataset.jobs.find((candidate) => candidate.jd_id === next.applicant.jobId) ?? null;
    const stance = suggestedStance(next.applicant, job);
    if (stanceOf(next.applicant) !== stance) {
      next = applyPlayerAction(next, { type: 'stance', value: stance }, dataset);
    }
  }
  return next;
}

/** Auto-plays the player's run using the current controls plus sensible launch decisions. */
export function autoPlay(state: RunState, dataset: Dataset): RunState {
  let next = state;
  let guard = 0;
  while (!next.outcome && guard < TOTAL_SPRINTS + 2) {
    next = autoPlayerChoice(next, dataset);
    if (!canResolve(next).ok) break;
    next = resolveSprint(next, dataset);
    guard += 1;
  }
  return next;
}

export interface SimPolicy {
  applicant?: {
    rigor: number;
    posture: Posture;
    probing: Probing;
    stance?: ApplicantStance;
    pickJob?: (offers: JobDescription[]) => JobDescription | null;
  };
  founder?: {
    ideaId?: string;
    preAllocation: FounderAllocation;
    postAllocation: FounderAllocation;
    launchAt: number;
    recruitPartner?: boolean;
  };
  quiet?: boolean;
}

/** Headless batch runner used by the sensitivity lab. */
export function simulateRun(
  seed: number,
  startTrack: Track,
  dataset: Dataset,
  policy: SimPolicy,
  quiet = true,
): RunState {
  let state = createRun({ seed, playerTrack: startTrack }, dataset);

  if (startTrack === 'APPLICANT' && policy.applicant) {
    state = applyPlayerAction(state, { type: 'rigor', value: policy.applicant.rigor }, dataset);
    state = applyPlayerAction(state, { type: 'posture', value: policy.applicant.posture }, dataset);
    state = applyPlayerAction(state, { type: 'probing', value: policy.applicant.probing }, dataset);
    if (policy.applicant.stance) {
      state = applyPlayerAction(state, { type: 'stance', value: policy.applicant.stance }, dataset);
    }
  }
  if (startTrack === 'FOUNDER' && policy.founder) {
    const ideaId = policy.founder.ideaId ?? [...dataset.ideas].sort((a, b) => ideaScore(b) - ideaScore(a))[0]?.idea_id;
    if (ideaId) state = applyPlayerAction(state, { type: 'selectIdea', ideaId }, dataset);
  }

  let guard = 0;
  while (!state.outcome && guard < TOTAL_SPRINTS + 2) {
    if (startTrack === 'APPLICANT' && policy.applicant) {
      if (!state.applicant.jobId && state.applicant.offers.length) {
        const offered = state.applicant.offers
          .map((id) => dataset.jobs.find((job) => job.jd_id === id))
          .filter((job): job is JobDescription => Boolean(job));
        const pick = policy.applicant.pickJob
          ? policy.applicant.pickJob(offered)
          : [...offered].sort((a, b) => jobCleanliness(b) - jobCleanliness(a))[0] ?? null;
        if (pick) state = applyPlayerAction(state, { type: 'acceptOffer', jobId: pick.jd_id }, dataset);
        if (pick && policy.applicant.stance) {
          state = applyPlayerAction(state, { type: 'stance', value: policy.applicant.stance }, dataset);
        }
      }
    }

    if (startTrack === 'FOUNDER' && policy.founder) {
      if (!state.founder.launched) {
        state = {
          ...state,
          founder: { ...state.founder, alloc: { ...policy.founder.preAllocation } },
        };
        if (state.founder.build >= policy.founder.launchAt) {
          state = applyPlayerAction(state, { type: 'launch' }, dataset);
        }
      } else {
        state = {
          ...state,
          founder: { ...state.founder, alloc: { ...policy.founder.postAllocation } },
        };
        if (policy.founder.recruitPartner && !state.founder.partnerOfferUsed) {
          state = applyPlayerAction(state, { type: 'recruitPartner' }, dataset);
        }
      }
    }

    if (!canResolve(state).ok) break;
    state = resolveSprint(state, dataset, { quiet });
    guard += 1;
  }
  return state;
}

export function playerTrackLabel(track: Track): string {
  return track === 'APPLICANT' ? 'Job' : 'Startup';
}
