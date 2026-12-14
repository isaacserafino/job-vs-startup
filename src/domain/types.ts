/**
 * Core domain types for Job vs. Startup.
 * All simulation state is plain, serializable data. The engine is pure.
 */

export type Track = 'APPLICANT' | 'FOUNDER';
export type ActorId = 'player' | 'rival';

export type CompanyScale = 'STARTUP_SEED' | 'MIDMARKET' | 'ENTERPRISE';
export type EmploymentType = 'FTE' | 'CONTRACTOR';
export type ExitOutcome = 'VOLUNTARY_EXIT' | 'MANAGED_OUT' | 'PIP_TERMINATION' | 'MUTUAL_SEPARATION';

export type HazardKind =
  | 'STATUS_THREAT'
  | 'SHADOW_SUPERIOR'
  | 'LEAD_BAIT_SWITCH'
  | 'LITERAL_COMPLIANCE_TRAP'
  | 'BACKCHANNEL_AMBUSH';

export type DiscoveryChannel =
  | 'APP_STORE_SEARCH'
  | 'WEB_SEO_UTILITY'
  | 'IDE_PLATFORM_PLUGIN'
  | 'STANDALONE_WEB_APP';

export type Probing = 'PASSIVE' | 'ACTIVE';
export type Posture = 'LITERAL' | 'CONTAINMENT';

export interface WorkHistoryEntry {
  role_id: string;
  company_name?: string;
  company_scale: CompanyScale;
  tech_first_culture: boolean;
  employment_type: EmploymentType;
  stated_role: string;
  actual_hierarchy_depth?: number;
  triggers_encountered: HazardKind[];
  compliments_received?: string[];
  criticisms_received?: string[];
  exit_outcome: ExitOutcome;
}

export interface JobDescription {
  jd_id: string;
  title: string;
  company_name?: string;
  company_size: number;
  is_remote: boolean;
  tech_vs_bureaucracy_ratio: number;
  soft_skill_keyword_density: number;
  fake_peer_risk_score: number;
  lead_bait_switch_flag: boolean;
  raw_text_snippet?: string;
  employment_type?: EmploymentType;
}

export interface StartupIdea {
  idea_id: string;
  concept_name: string;
  target_problem_clarity: number;
  self_serve_onboarding_fit: number;
  primary_discovery_channel: DiscoveryChannel;
  persuasion_dependency_score: number;
  /** Optional extension: gross monthly revenue per active user, in dollars. */
  revenue_per_user?: number;
  blurb?: string;
}

export interface Dataset {
  workHistory: WorkHistoryEntry[];
  jobs: JobDescription[];
  ideas: StartupIdea[];
}

export interface Calibration {
  sampleSize: number;
  techFirstShare: number;
  hazardWeights: Record<HazardKind, number>;
  hazardShare: Record<HazardKind, number>;
  dominantHazard: HazardKind | null;
  note: string;
}

export interface FounderAllocation {
  core: number;
  onboarding: number;
  discovery: number;
  outreach: number;
}

export type ApplicantStance = 'SHIP' | 'MANAGE_UP' | 'LAY_LOW' | 'DOCUMENT';

export interface ApplicantActor {
  kind: 'APPLICANT';
  stage: number;
  suspicion: number;
  delivery: number;
  jobId: string | null;
  employedSprints: number;
  searchSprints: number;
  offers: string[];
  rigor: number;
  probing: Probing;
  posture: Posture;
  /** How the current two-week sprint is spent while employed. */
  stance: ApplicantStance;
  hazardCounts: Record<HazardKind, number>;
  stageSprints: number;
  pipSprintsLeft: number | null;
  recoveryStreak: number;
  fired: boolean;
  lastNote: string;
}

export interface PartnerState {
  status: 'NONE' | 'ACTIVE' | 'GHOSTED';
  sprintsLeft: number;
}

export interface FounderActor {
  kind: 'FOUNDER';
  ideaId: string | null;
  build: number;
  onboarding: number;
  quality: number;
  audience: number;
  discoveryStock: number;
  users: number;
  mrr: number;
  totalUsersEver: number;
  marketLuck: number;
  hype: number;
  launched: boolean;
  launchSprint: number | null;
  sprintsSinceLaunch: number;
  alloc: FounderAllocation;
  partner: PartnerState;
  partnerOfferUsed: boolean;
  equityLost: number;
  stage: number;
  voidSprints: number;
  lastGrowth: number;
  lastNote: string;
}

export type Actor = ApplicantActor | FounderActor;

export interface RunConfig {
  seed: number;
  playerTrack: Track;
}

export type EventTone = 'neutral' | 'good' | 'warn' | 'bad';

export type SprintContractKind =
  | 'LAND_OFFER'
  | 'SCOUT'
  | 'HOLD_LINE'
  | 'QUIET'
  | 'DELIVER'
  | 'KEEP_STAGE'
  | 'PICK_PROJECT'
  | 'BUILD'
  | 'PREPARE'
  | 'LAUNCH'
  | 'GROW'
  | 'MILESTONE'
  | 'ACTIVATE';

export type ContractRewardStat =
  | 'suspicion'
  | 'delivery'
  | 'build'
  | 'onboarding'
  | 'hype'
  | 'discoveryStock';

export interface ContractBaseline {
  suspicion: number;
  delivery: number;
  stage: number;
  hazards: number;
  build: number;
  onboarding: number;
  users: number;
  offers: number;
}

/** A visible, single-sprint objective with a concrete reward. */
export interface SprintContract {
  kind: SprintContractKind;
  track: Track;
  label: string;
  detail: string;
  target: number;
  rewardLabel: string;
  reward: { stat: ContractRewardStat; amount: number };
  baseline: ContractBaseline;
}

export interface SimEvent {
  id: string;
  sprint: number;
  actor: ActorId | 'world';
  kind:
    | 'hazard'
    | 'stage'
    | 'search'
    | 'launch'
    | 'growth'
    | 'market'
    | 'partner'
    | 'contract'
    | 'system'
    | 'outcome';
  tone: EventTone;
  title: string;
  body: string;
  tags?: string[];
}

export interface TimelinePoint {
  sprint: number;
  applicant: {
    suspicion: number;
    stage: number;
    employed: boolean;
    delivery: number;
  };
  founder: {
    users: number;
    mrr: number;
    stage: number;
    launched: boolean;
    build: number;
    hype: number;
  };
}

export type Verdict =
  | 'APPLICANT_VICTORY_CLEAN'
  | 'APPLICANT_VICTORY_FRICTION'
  | 'APPLICANT_CONTAINED'
  | 'APPLICANT_PIP'
  | 'APPLICANT_FIRED'
  | 'APPLICANT_NO_TENURE'
  | 'FOUNDER_VICTORY'
  | 'FOUNDER_GRAVEYARD';

export interface RunOutcome {
  kind: Verdict;
  win: boolean;
  grade: 'S' | 'A' | 'B' | 'C' | 'D' | 'F';
  title: string;
  headline: string;
  detail: string;
  sprint: number;
  playerTrack: Track;
}

export interface RivalDoctrine {
  applicantRigor: number;
  applicantPosture: Posture;
  applicantProbing: Probing;
  founderIdeaId: string | null;
  founderLaunchAt: number;
  founderPostAllocation: FounderAllocation;
  note: string;
}

export interface RunState {
  version: 1;
  config: RunConfig;
  sprint: number;
  applicant: ApplicantActor;
  founder: FounderActor;
  events: SimEvent[];
  timeline: TimelinePoint[];
  outcome: RunOutcome | null;
  rivalDoctrine: RivalDoctrine;
  startedAt: number;
  lastResolvedSprint: number;
  /** Consecutive sprint contracts cleared. Optional so older saves keep working. */
  momentum?: number;
  bestMomentum?: number;
  /** The contract for the sprint currently being played. */
  contract?: SprintContract | null;
}

export const HAZARD_LABELS: Record<HazardKind, string> = {
  STATUS_THREAT: 'Status Threat',
  SHADOW_SUPERIOR: 'Shadow Superior',
  LEAD_BAIT_SWITCH: 'Lead Bait-and-Switch',
  LITERAL_COMPLIANCE_TRAP: 'Literal Compliance Trap',
  BACKCHANNEL_AMBUSH: 'Backchannel Ambush',
};

export const HAZARD_SHORT: Record<HazardKind, string> = {
  STATUS_THREAT: 'STATUS',
  SHADOW_SUPERIOR: 'SHADOW',
  LEAD_BAIT_SWITCH: 'LEAD',
  LITERAL_COMPLIANCE_TRAP: 'LITERAL',
  BACKCHANNEL_AMBUSH: 'BACKCHANNEL',
};

export const APPLICANT_STAGES = [
  {
    n: 0,
    name: 'Clean Onboarding',
    blurb: 'Tickets complete. No social friction on record.',
    short: 'CLEAN',
  },
  {
    n: 1,
    name: 'Subtle Social Friction',
    blurb: 'Passive-aggressive irritation. Reviews arrive late, then later.',
    short: 'FRICTION',
  },
  {
    n: 2,
    name: 'Managerial Intervention',
    blurb: 'A 1:1 about "tone," "alignment," or "collaboration."',
    short: 'INTERVENTION',
  },
  {
    n: 3,
    name: 'Bureaucratic Containment',
    blurb: 'Formal PIP. Scope removed. Promotions frozen.',
    short: 'PIP',
  },
  {
    n: 4,
    name: 'Termination',
    blurb: 'Fired or managed out with zero code defects.',
    short: 'FIRED',
  },
] as const;

export const APPLICANT_STANCES: Array<{
  value: ApplicantStance;
  label: string;
  hint: string;
}> = [
  {
    value: 'SHIP',
    label: 'Ship',
    hint: 'Do the actual job. Delivery rises; visibility cuts both ways.',
  },
  {
    value: 'MANAGE_UP',
    label: 'Manage up',
    hint: 'Absorb the narrative. Less suspicion, more status threat.',
  },
  {
    value: 'LAY_LOW',
    label: 'Lay low',
    hint: 'Low surface area. Fewer incidents, slower delivery.',
  },
  {
    value: 'DOCUMENT',
    label: 'Document',
    hint: 'Paper trail. Blunts compliance traps and backchannel ambushes.',
  },
];

export const FOUNDER_STAGES = [
  {
    n: 0,
    name: 'Clean Build',
    blurb: 'A working system. This will not be the difficulty.',
    short: 'BUILD',
  },
  {
    n: 1,
    name: 'Lip Service Mirage',
    blurb: 'Warm words from contacts. No one clicks the link.',
    short: 'MIRAGE',
  },
  {
    n: 2,
    name: 'Launch Void',
    blurb: 'Zero installs. Strangers are angry about a product they did not try.',
    short: 'VOID',
  },
  {
    n: 3,
    name: 'Partner Trap',
    blurb: 'Equity spent. Growth absent. Co-founder last seen "cooking."',
    short: 'PARTNER',
  },
  {
    n: 4,
    name: 'Code Graveyard',
    blurb: 'A flawless product with no users. Revisionist post-mortems inbound.',
    short: 'GRAVEYARD',
  },
] as const;

export const DISCIPLINE_LABELS: Record<DiscoveryChannel, string> = {
  APP_STORE_SEARCH: 'App Store Search',
  WEB_SEO_UTILITY: 'Web SEO Utility',
  IDE_PLATFORM_PLUGIN: 'IDE / Platform Plugin',
  STANDALONE_WEB_APP: 'Standalone Web App',
};

export const TOTAL_SPRINTS = 26;
export const MIN_TENURE_SPRINTS = 20;
export const FOUNDER_USER_GOAL = 100;
export const FOUNDER_MRR_GOAL = 1000;
export const PIP_LENGTH = 4;
