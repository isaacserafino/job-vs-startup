import { useEffect, useRef, useState } from 'react';
import type {
  ApplicantStance,
  Dataset,
  FounderAllocation,
  Posture,
  Probing,
  RunState,
  SimEvent,
  Track,
} from '../domain/types';
import {
  APPLICANT_STAGES,
  APPLICANT_STANCES,
  FOUNDER_MRR_GOAL,
  FOUNDER_STAGES,
  FOUNDER_USER_GOAL,
  HAZARD_LABELS,
  MIN_TENURE_SPRINTS,
  TOTAL_SPRINTS,
} from '../domain/types';
import {
  applyPlayerAction,
  canResolve,
  contractFor,
  contractMet,
  MOMENTUM_MILESTONES,
  previewApplicant,
  previewFounder,
  resolveSprint,
  suggestedStance,
  type PlayerAction,
} from '../domain/engine';
import { channelFit, effectiveOnboarding, founderQuality, HAZARD_ORDER, jobCleanliness, jobRisk } from '../domain/metrics';
import { cx, formatMoney, formatNumber, formatPct, seedLabel } from '../lib/format';
import { TRACK_LABEL, TRACK_TITLE } from '../lib/labels';
import { playLose, playResolve, playStageDown, playStageUp, playWin } from '../lib/sound';
import { ActionDeck, type ActionChoice } from '../components/ActionDeck';
import { EventFeed } from '../components/EventFeed';
import { IdeaCard } from '../components/IdeaCard';
import { JobCard } from '../components/JobCard';
import { ShareButton } from '../components/ShareButton';
import { JobScene, StartupScene } from '../components/SceneIllustrations';
import {
  Chip,
  EmptyState,
  Eyebrow,
  Icon,
  Meter,
  SimpleBar,
  StageLadder,
  Stat,
  type IconName,
} from '../components/ui';

const SEARCH_STYLES: Array<ActionChoice<string> & { rigor: number }> = [
  { value: '20', rigor: 20, label: 'Open net', hint: 'More offers. Messier rooms.', icon: 'filter', meta: '20%' },
  { value: '55', rigor: 55, label: 'Balanced', hint: 'Some signal. Some volume.', icon: 'target', meta: '55%' },
  { value: '75', rigor: 75, label: 'Selective', hint: 'Cleaner rooms. Thinner pipeline.', icon: 'filter', meta: '75%' },
  { value: '90', rigor: 90, label: 'Sniper', hint: 'Only the safest roles.', icon: 'target', meta: '90%' },
];

const POSTURE_CHOICES: Array<ActionChoice<Posture>> = [
  { value: 'LITERAL', label: 'Literal', hint: 'Answer the question.', icon: 'mask', meta: 'DIRECT' },
  { value: 'CONTAINMENT', label: 'Containment', hint: 'Assume politics.', icon: 'mask', meta: 'GUARDED' },
];

const PROBING_CHOICES: Array<ActionChoice<Probing>> = [
  { value: 'PASSIVE', label: 'Read the room', hint: 'Say less.', icon: 'ask', meta: 'QUIET' },
  { value: 'ACTIVE', label: 'Ask directly', hint: 'Clarify. Get flagged.', icon: 'ask', meta: 'LOUD' },
];

const STANCE_ICONS: Record<ApplicantStance, IconName> = {
  SHIP: 'ship',
  MANAGE_UP: 'manageUp',
  LAY_LOW: 'layLow',
  DOCUMENT: 'document',
};

const STANCE_META: Record<ApplicantStance, string> = {
  SHIP: '+DELIVERY',
  MANAGE_UP: '−SUSPICION',
  LAY_LOW: 'LOW RISK',
  DOCUMENT: 'ANTI-TRAP',
};

const STANCE_HINTS: Record<ApplicantStance, string> = {
  SHIP: 'Do the actual job.',
  MANAGE_UP: 'Absorb the narrative.',
  LAY_LOW: 'Low surface area.',
  DOCUMENT: 'Build a paper trail.',
};

const STANCE_CHOICES: Array<ActionChoice<ApplicantStance>> = APPLICANT_STANCES.map((entry) => ({
  value: entry.value,
  label: entry.label,
  hint: STANCE_HINTS[entry.value],
  icon: STANCE_ICONS[entry.value],
  meta: STANCE_META[entry.value],
}));

interface Playbook {
  id: string;
  label: string;
  hint: string;
  icon: IconName;
  meta: string;
  tone?: 'lime' | 'cyan' | 'amber' | 'red';
  alloc: FounderAllocation;
}

const PRE_PLAYBOOKS: Playbook[] = [
  { id: 'ship', label: 'Ship', hint: 'Fastest route to launch.', icon: 'build', meta: 'BUILD', tone: 'cyan', alloc: { core: 70, onboarding: 15, discovery: 10, outreach: 5 } },
  { id: 'balanced', label: 'Balanced', hint: 'Build, activate, and tease.', icon: 'target', meta: 'MIX', alloc: { core: 55, onboarding: 20, discovery: 20, outreach: 5 } },
  { id: 'polish', label: 'Polish', hint: 'Activation over speed.', icon: 'mask', meta: 'QUALITY', tone: 'lime', alloc: { core: 35, onboarding: 40, discovery: 15, outreach: 10 } },
  { id: 'audience', label: 'Tease', hint: 'Grow the audience early.', icon: 'growth', meta: 'AUDIENCE', tone: 'amber', alloc: { core: 40, onboarding: 15, discovery: 30, outreach: 15 } },
  { id: 'hype', label: 'Hype', hint: 'Warm words. Thin proof.', icon: 'megaphone', meta: 'HYPE', tone: 'red', alloc: { core: 35, onboarding: 15, discovery: 10, outreach: 40 } },
];

const POST_PLAYBOOKS: Playbook[] = [
  { id: 'maintain', label: 'Maintain', hint: 'Keep quality and activation alive.', icon: 'build', meta: 'STEADY', alloc: { core: 30, onboarding: 30, discovery: 30, outreach: 10 } },
  { id: 'compound', label: 'Compound', hint: 'Feed passive discovery.', icon: 'growth', meta: 'GROWTH', tone: 'amber', alloc: { core: 15, onboarding: 20, discovery: 60, outreach: 5 } },
  { id: 'retain', label: 'Retain', hint: 'Starve churn. Accept slower growth.', icon: 'mask', meta: 'CHURN', tone: 'lime', alloc: { core: 30, onboarding: 45, discovery: 15, outreach: 10 } },
  { id: 'blitz', label: 'Blitz', hint: 'Outreach spike. Short memory.', icon: 'megaphone', meta: 'SPIKE', tone: 'red', alloc: { core: 15, onboarding: 20, discovery: 15, outreach: 50 } },
];

export function ArenaScreen({
  dataset,
  run,
  onRunChange,
  onOpenReport,
  onNewRun,
}: {
  dataset: Dataset;
  run: RunState;
  onRunChange: (run: RunState) => void;
  onOpenReport: () => void;
  onNewRun: () => void;
}) {
  const [auto, setAuto] = useState(false);
  const [outcomeOpen, setOutcomeOpen] = useState(false);
  const [pane, setPane] = useState<'decide' | 'status' | 'log'>('decide');
  const [flash, setFlash] = useState<SprintFlash | null>(null);
  const previousStage = useRef<number | null>(null);
  const previousOutcome = useRef<string | null>(null);
  const track = run.config.playerTrack;
  const resolved = run.lastResolvedSprint;
  const currentSprint = run.outcome ? Math.min(resolved, TOTAL_SPRINTS) : Math.min(run.sprint, TOTAL_SPRINTS);
  const resolution = canResolve(run);

  useEffect(() => {
    const stage = track === 'APPLICANT' ? run.applicant.stage : run.founder.stage;
    if (previousStage.current !== null && stage !== previousStage.current) {
      if (stage > previousStage.current) playStageUp();
      else playStageDown();
    }
    previousStage.current = stage;
  }, [run.applicant.stage, run.founder.stage, track]);

  useEffect(() => {
    if (run.outcome && previousOutcome.current !== run.outcome.kind) {
      if (run.outcome.win) playWin();
      else playLose();
      previousOutcome.current = run.outcome.kind;
    }
    if (!run.outcome) previousOutcome.current = null;
  }, [run.outcome]);

  useEffect(() => {
    if (run.outcome) {
      setAuto(false);
      setOutcomeOpen(true);
      setFlash(null);
    }
  }, [run.outcome]);

  useEffect(() => {
    if (!auto) return;
    if (run.outcome) {
      setAuto(false);
      return;
    }
    const timer = window.setTimeout(() => {
      const prepared = autoPrepare(run, dataset);
      if (!canResolve(prepared).ok) {
        setAuto(false);
        return;
      }
      playResolve();
      const next = resolveSprint(prepared, dataset);
      setAuto(false);
      setFlash(next.outcome ? null : buildSprintFlash(run, next));
      onRunChange(next);
    }, 620);
    return () => window.clearTimeout(timer);
  }, [auto, dataset, onRunChange, run]);

  function act(action: PlayerAction) {
    onRunChange(applyPlayerAction(run, action, dataset));
  }

  function advance() {
    if (!resolution.ok) return;
    playResolve();
    const next = resolveSprint(run, dataset);
    setFlash(next.outcome ? null : buildSprintFlash(run, next));
    onRunChange(next);
  }

  const status = arenaStatus(run);

  return (
    <main className="screen arena-screen">
      <header className="arena-hud">
        <div className="hud-main">
          <div className="hud-sprint">
            <span className="mono-label">SPRINT</span>
            <strong>{String(currentSprint).padStart(2, '0')}</strong>
            <span className="hud-total">/{TOTAL_SPRINTS}</span>
          </div>
          <Chip tone={status.tone}>{status.label}</Chip>
        </div>
        <div className="sprint-ticks" aria-hidden="true">
          {Array.from({ length: TOTAL_SPRINTS }, (_, index) => (
            <span
              key={index}
              className={cx(
                'sprint-tick',
                index + 1 <= resolved && 'is-done',
                index + 1 === currentSprint && !run.outcome && 'is-current',
              )}
            />
          ))}
        </div>
        <div className="hud-sub">
          <span className="hud-track">
            <Icon name={track === 'APPLICANT' ? 'job' : 'startup'} size={13} /> {TRACK_TITLE[track]}
          </span>
          {(run.momentum ?? 0) > 0 && (
            <span className="hud-momentum">
              <Icon name="bolt" size={10} /> ×{run.momentum} momentum
            </span>
          )}
          <span className="arena-seed">seed {seedLabel(run.config.seed)}</span>
        </div>
      </header>

      {!resolution.ok && !run.outcome && (
        <div className="arena-blocker">
          <Icon name="warning" size={14} /> {resolution.reason}
        </div>
      )}

      <nav className="arena-tabs" aria-label="Arena view">
        <button
          type="button"
          className={cx('arena-tab', pane === 'decide' && 'is-active')}
          onClick={() => setPane('decide')}
          aria-pressed={pane === 'decide'}
        >
          <Icon name="arena" size={16} /> Act
        </button>
        <button
          type="button"
          className={cx('arena-tab', pane === 'status' && 'is-active')}
          onClick={() => setPane('status')}
          aria-pressed={pane === 'status'}
        >
          <Icon name="report" size={16} /> Stats
        </button>
        <button
          type="button"
          className={cx('arena-tab', pane === 'log' && 'is-active')}
          onClick={() => setPane('log')}
          aria-pressed={pane === 'log'}
        >
          <Icon name="data" size={16} /> Log
        </button>
      </nav>

      <div className="arena-pane">
        {pane === 'decide' && (
          <section className="arena-stack">
            <SprintContractCard run={run} />
            {track === 'APPLICANT' ? (
              <ApplicantControls dataset={dataset} run={run} act={act} />
            ) : (
              <FounderControls dataset={dataset} run={run} act={act} />
            )}
          </section>
        )}

        {pane === 'status' && (
          <section className="arena-stack">
            {track === 'APPLICANT' ? (
              <ApplicantTelemetry dataset={dataset} run={run} />
            ) : (
              <FounderTelemetry dataset={dataset} run={run} />
            )}
            <RivalCard dataset={dataset} run={run} />
          </section>
        )}

        {pane === 'log' && (
          <section className="arena-stack">
            <EventFeed events={run.events} compact />
          </section>
        )}
      </div>

      <div className="arena-dock">
        <button
          type="button"
          className={cx('btn', 'btn-ghost', 'dock-auto', auto && 'is-active')}
          onClick={() => {
            setFlash(null);
            setAuto((value) => !value);
          }}
          disabled={Boolean(run.outcome)}
        >
          {auto ? 'Pause' : 'Auto'}
        </button>
        <button
          type="button"
          className="btn btn-primary dock-resolve"
          onClick={advance}
          disabled={!resolution.ok}
          title={resolution.reason}
        >
          {run.outcome ? 'Run concluded' : 'Resolve sprint'}
          <span className="btn-glyph">→</span>
        </button>
      </div>

      {flash && (
        <div className="sprint-overlay" role="dialog" aria-modal="true" aria-label="Sprint result">
          <div className={cx('sprint-card', `is-${flash.tone}`)}>
            <div className="sprint-head">
              <span className={cx('sprint-stamp', `is-${flash.tone}`)}>
                <Icon name={flash.track === 'APPLICANT' ? 'job' : 'startup'} size={22} />
                <strong>S{String(flash.sprint).padStart(2, '0')}</strong>
              </span>
              <div className="sprint-head-copy">
                <span className="mono-label">{flash.kicker}</span>
                <h2>{flash.headline}</h2>
              </div>
              <button type="button" className="sprint-close" aria-label="Close sprint result" onClick={() => setFlash(null)}>
                <Icon name="close" size={15} />
              </button>
            </div>

            <div className="sprint-deltas">
              {flash.deltas.map((delta) => (
                <div className={cx('sprint-delta', `tone-${delta.tone}`)} key={delta.label}>
                  <span>{delta.label}</span>
                  <strong>{delta.value}</strong>
                </div>
              ))}
            </div>

            {flash.contract && (
              <div className={cx('sprint-contract', flash.contract.met ? 'is-met' : 'is-missed')}>
                <div className="sprint-contract-head">
                  <span className="mono-label">Sprint contract</span>
                  <span className={cx('contract-stamp', flash.contract.met ? 'is-met' : 'is-missed')}>
                    {flash.contract.met ? 'CLEARED' : 'MISSED'}
                  </span>
                </div>
                <strong>{flash.contract.label}</strong>
                <p>
                  {flash.contract.met
                    ? `Reward: ${flash.contract.reward}. ${flash.contract.momentum > 0 ? `Momentum ×${flash.contract.momentum}.` : ''}`
                    : `Reward withheld: ${flash.contract.reward}.`}
                </p>
                {flash.contract.milestone && (
                  <p className="sprint-contract-bonus">
                    <Icon name="bolt" size={10} /> Milestone bonus: {flash.contract.milestoneBonus}
                  </p>
                )}
                <div className="sprint-contract-foot">
                  <span className={cx('momentum-pill', flash.contract.momentum > 0 && 'is-live')}>
                    <Icon name="bolt" size={10} /> Momentum ×{flash.contract.momentum}
                  </span>
                  {flash.contract.nextLabel && <span>Next: {flash.contract.nextLabel}</span>}
                </div>
              </div>
            )}

            {flash.event && (
              <div className={cx('sprint-event', `event-${flash.event.tone}`)}>
                <span className="mono-label">{flash.event.kind.replaceAll('-', ' ')}</span>
                <strong>{flash.event.title}</strong>
                <p>{flash.event.body}</p>
              </div>
            )}
            {!flash.event && (
              <p className="sprint-quiet">
                {flash.track === 'FOUNDER' ? 'Quiet sprint. The build moved.' : 'No incident. The room stayed quiet.'}
              </p>
            )}

            <div className="sprint-actions">
              <button type="button" className="btn btn-primary" onClick={() => setFlash(null)}>
                Next sprint <span className="btn-glyph">→</span>
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setFlash(null);
                  setPane('log');
                }}
              >
                See log
              </button>
            </div>
          </div>
        </div>
      )}

      {run.outcome && outcomeOpen && (
        <div className="outcome-overlay" role="dialog" aria-modal="true" aria-label="Run outcome">
          <div className={cx('outcome-card', run.outcome.win ? 'is-win' : 'is-loss')}>
            <div className="outcome-top">
              <span className={cx('outcome-grade', `grade-${run.outcome.grade}`)}>{run.outcome.grade}</span>
              <div>
                <Eyebrow>
                  {run.outcome.win ? 'Survived the comparison' : 'Run concluded'} · sprint {run.outcome.sprint}
                </Eyebrow>
                <h2>{run.outcome.title}</h2>
              </div>
            </div>
            <p className="outcome-headline">{run.outcome.headline}</p>
            <div className="outcome-meta">
              <span>
                <span className="mono-label">TRACK</span>
                {TRACK_LABEL[run.outcome.playerTrack]}
              </span>
              <span>
                <span className="mono-label">SEED</span>
                {seedLabel(run.config.seed)}
              </span>
              <span>
                <span className="mono-label">GRADE</span>
                {run.outcome.grade}
              </span>
            </div>
            <div className="outcome-actions">
              <button type="button" className="btn btn-primary" onClick={onOpenReport}>
                See the report <span className="btn-glyph">→</span>
              </button>
              <ShareButton run={run} />
              <button type="button" className="btn btn-ghost" onClick={() => setOutcomeOpen(false)}>
                Stay in arena
              </button>
              <button type="button" className="btn btn-ghost" onClick={onNewRun}>
                New run
              </button>
            </div>
          </div>
        </div>
      )}

      {run.outcome && !outcomeOpen && (
        <button type="button" className="outcome-pill" onClick={() => setOutcomeOpen(true)}>
          <span className={cx('outcome-pill-grade', `grade-${run.outcome.grade}`)}>{run.outcome.grade}</span>
          {run.outcome.title} · view outcome
        </button>
      )}
    </main>
  );
}

function arenaStatus(run: RunState): { label: string; tone: 'neutral' | 'good' | 'warn' | 'bad' | 'accent' } {
  if (run.outcome) {
    return { label: run.outcome.win ? 'RUN WON' : 'RUN FAILED', tone: run.outcome.win ? 'good' : 'bad' };
  }
  if (run.config.playerTrack === 'APPLICANT') {
    const actor = run.applicant;
    if (actor.jobId) {
      return { label: `EMPLOYED · S${actor.stage}`, tone: actor.stage >= 3 ? 'bad' : actor.stage >= 2 ? 'warn' : 'good' };
    }
    return { label: 'SEARCHING', tone: 'warn' };
  }
  const actor = run.founder;
  if (!actor.ideaId) return { label: 'NO PROJECT', tone: 'warn' };
  if (!actor.launched) return { label: `BUILDING · ${Math.round(actor.build)}%`, tone: actor.build >= 50 ? 'accent' : 'neutral' };
  return { label: `${Math.round(actor.users)} USERS`, tone: actor.users >= FOUNDER_USER_GOAL ? 'good' : 'warn' };
}

function SprintContractCard({ run }: { run: RunState }) {
  const contract = run.outcome ? null : run.contract ?? contractFor(run);
  if (!contract) return null;
  const momentum = run.momentum ?? 0;
  const nextMilestone = MOMENTUM_MILESTONES.find((value) => value > momentum);
  const ready = contractMet(contract, run) && ['PICK_PROJECT', 'LAND_OFFER', 'SCOUT', 'LAUNCH'].includes(contract.kind);
  const label = ready
    ? contract.kind === 'PICK_PROJECT'
      ? 'Project selected'
      : contract.kind === 'LAND_OFFER'
        ? 'Offer accepted'
        : contract.kind === 'SCOUT'
          ? 'Pipeline refilled'
          : 'Launched'
    : contract.label;

  return (
    <div className={cx('contract-card', contract.track === 'FOUNDER' ? 'is-startup' : 'is-job', ready && 'is-ready')}>
      <span className="contract-mark">
        <Icon name={ready ? 'check' : contract.track === 'APPLICANT' ? 'job' : 'startup'} size={19} />
      </span>
      <div className="contract-main">
        <div className="contract-head">
          <span className="mono-label">Sprint contract · S{String(run.sprint).padStart(2, '0')}</span>
          <Chip tone={ready ? 'good' : 'accent'}>{ready ? 'READY' : contract.rewardLabel}</Chip>
        </div>
        <h3>{label}</h3>
        <p>{ready ? 'Resolve the sprint to bank the reward.' : contract.detail}</p>
        <div className="contract-foot">
          <span className={cx('momentum-pill', momentum > 0 && 'is-live')}>
            <Icon name="bolt" size={10} /> Momentum ×{momentum}
          </span>
          <span>{nextMilestone ? `Milestone bonus at ×${nextMilestone}` : 'Milestone bonuses banked'}</span>
        </div>
      </div>
    </div>
  );
}

function autoPrepare(state: RunState, dataset: Dataset): RunState {
  if (state.config.playerTrack === 'FOUNDER') {
    let next = state;
    if (!next.founder.ideaId) {
      const ranked = [...dataset.ideas].sort((a, b) => channelFit(b) - channelFit(a));
      if (ranked[0]) next = applyPlayerAction(next, { type: 'selectIdea', ideaId: ranked[0].idea_id }, dataset);
    }
    if (!next.founder.launched && next.founder.build >= 55) {
      next = applyPlayerAction(next, { type: 'launch' }, dataset);
    }
    if (next.founder.launched && next.founder.alloc.discovery < 50) {
      next = applyPlayerAction(
        next,
        { type: 'allocationPreset', value: { core: 20, onboarding: 20, discovery: 60, outreach: 0 } },
        dataset,
      );
    }
    return next;
  }

  if (!state.applicant.jobId && state.applicant.offers.length) {
    const best = state.applicant.offers
      .map((id) => dataset.jobs.find((job) => job.jd_id === id))
      .filter((job): job is NonNullable<typeof job> => Boolean(job))
      .sort((a, b) => jobCleanliness(b) - jobCleanliness(a))[0];
    if (best) return applyPlayerAction(state, { type: 'acceptOffer', jobId: best.jd_id }, dataset);
  }
  if (state.applicant.jobId) {
    const job = dataset.jobs.find((candidate) => candidate.jd_id === state.applicant.jobId) ?? null;
    const stance = suggestedStance(state.applicant, job);
    if ((state.applicant.stance ?? 'SHIP') !== stance) {
      return applyPlayerAction(state, { type: 'stance', value: stance }, dataset);
    }
  }
  return state;
}

/* ------------------------------------------------------------------------- */
/* Applicant                                                                  */
/* ------------------------------------------------------------------------- */

function ApplicantControls({
  dataset,
  run,
  act,
}: {
  dataset: Dataset;
  run: RunState;
  act: (action: PlayerAction) => void;
}) {
  const actor = run.applicant;
  const preview = previewApplicant(run, dataset);
  const [confirmResign, setConfirmResign] = useState(false);
  const job = actor.jobId ? dataset.jobs.find((candidate) => candidate.jd_id === actor.jobId) ?? null : null;
  const offers = actor.offers
    .map((id) => dataset.jobs.find((candidate) => candidate.jd_id === id))
    .filter((candidate): candidate is NonNullable<typeof candidate> => Boolean(candidate));
  const pipelineChance = 0.92 - 0.7 * (actor.rigor / 100);
  const stance = actor.stance ?? preview.stance;
  const suggested = suggestedStance(actor, job);

  if (job) {
    return (
      <>
        <div className="panel role-panel">
          <div className="panel-head">
            <div>
              <Eyebrow>Current role</Eyebrow>
              <h3>{job.title}</h3>
            </div>
            <Chip tone={jobRisk(job) > 0.6 ? 'bad' : jobRisk(job) > 0.42 ? 'warn' : 'good'}>{preview.band}</Chip>
          </div>
          <div className="role-meta">
            <span>{job.company_name ?? 'Undisclosed company'}</span>
            <span>{job.is_remote ? 'Remote' : 'On-site'}</span>
            <span>Risk {formatPct(preview.risk)}</span>
          </div>
          <JobScene />

          <ActionDeck
            label="This sprint"
            options={STANCE_CHOICES}
            value={stance}
            onChange={(value) => act({ type: 'stance', value })}
          />

          {suggested !== stance && (
            <button type="button" className="suggest-button" onClick={() => act({ type: 'stance', value: suggested })}>
              <Icon name="bolt" size={13} />
              Try {APPLICANT_STANCES.find((entry) => entry.value === suggested)?.label ?? suggested}
            </button>
          )}

          <details className="fold mini-fold">
            <summary>
              <span>
                <span className="fold-title">Room tactics</span>
                <span className="fold-hint">
                  {actor.posture.toLowerCase()} · {actor.probing.toLowerCase()}
                </span>
              </span>
            </summary>
            <div className="fold-body">
              <ActionDeck
                options={POSTURE_CHOICES}
                value={actor.posture}
                onChange={(value) => act({ type: 'posture', value })}
              />
              <ActionDeck
                options={PROBING_CHOICES}
                value={actor.probing}
                onChange={(value) => act({ type: 'probing', value })}
              />
            </div>
          </details>

          <div className="role-foot">
            <span className="mono-label">
              {actor.employedSprints} EMPLOYED · {MIN_TENURE_SPRINTS} NEEDED
            </span>
            {confirmResign ? (
              <span className="confirm-row">
                <button
                  type="button"
                  className="btn btn-danger btn-small"
                  onClick={() => {
                    act({ type: 'resign' });
                    setConfirmResign(false);
                  }}
                >
                  Confirm
                </button>
                <button type="button" className="btn btn-ghost btn-small" onClick={() => setConfirmResign(false)}>
                  Cancel
                </button>
              </span>
            ) : (
              <button type="button" className="text-button danger" onClick={() => setConfirmResign(true)}>
                Resign
              </button>
            )}
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="panel">
        <div className="panel-head">
          <div>
            <Eyebrow>The search</Eyebrow>
            <h3>Find a job</h3>
          </div>
          <Chip tone="neutral">STAGE {actor.stage}</Chip>
        </div>
        <JobScene />

        <ActionDeck
          label="Filter"
          options={SEARCH_STYLES.map(({ rigor, ...option }) => ({ ...option, value: String(rigor) }))}
          value={String(closest(SEARCH_STYLES.map((entry) => entry.rigor), actor.rigor))}
          onChange={(value) => act({ type: 'rigor', value: Number(value) })}
        />

        <details className="fold mini-fold">
          <summary>
            <span>
              <span className="fold-title">Interview style</span>
              <span className="fold-hint">
                {actor.posture.toLowerCase()} · {actor.probing.toLowerCase()}
              </span>
            </span>
          </summary>
          <div className="fold-body">
            <ActionDeck
              options={POSTURE_CHOICES}
              value={actor.posture}
              onChange={(value) => act({ type: 'posture', value })}
            />
            <ActionDeck
              options={PROBING_CHOICES}
              value={actor.probing}
              onChange={(value) => act({ type: 'probing', value })}
            />
          </div>
        </details>

        <div className="mini-stats">
          <span>
            <strong>{preview.eligible}</strong> roles fit
          </span>
          <span>
            <strong>{formatPct(pipelineChance)}</strong> new pipeline
          </span>
          <span>
            <strong>{offers.length}</strong> offers
          </span>
        </div>
      </div>

      <div className="panel">
        <div className="panel-head">
          <div>
            <Eyebrow>Pipeline</Eyebrow>
            <h3>{offers.length ? `${offers.length} offer${offers.length === 1 ? '' : 's'}` : 'No offers'}</h3>
          </div>
          <Chip tone={offers.length ? 'accent' : 'warn'}>{offers.length} LIVE</Chip>
        </div>
        {offers.length === 0 ? (
          <EmptyState title="Nothing came back.">
            Widen the filter, or resolve a sprint for a new pipeline.
          </EmptyState>
        ) : (
          <div className="offer-list">
            {offers.map((offer) => (
              <JobCard key={offer.jd_id} job={offer} onAccept={(id) => act({ type: 'acceptOffer', jobId: id })} />
            ))}
          </div>
        )}
      </div>
    </>
  );
}

function ApplicantTelemetry({ dataset, run }: { dataset: Dataset; run: RunState }) {
  const actor = run.applicant;
  const preview = previewApplicant(run, dataset);
  const stage = Math.min(4, actor.stage);
  const suspicionTone = actor.suspicion >= 72 ? 'red' : actor.suspicion >= 46 ? 'amber' : 'lime';

  return (
    <>
      <div className="panel">
        <div className="panel-head">
          <div>
            <Eyebrow>Job telemetry</Eyebrow>
            <h3>Managerial suspicion</h3>
          </div>
          <Chip tone={stage >= 3 ? 'bad' : stage >= 2 ? 'warn' : stage === 1 ? 'neutral' : 'good'}>
            {APPLICANT_STAGES[stage]?.short ?? 'N/A'}
          </Chip>
        </div>

        <Meter
          label="Suspicion"
          value={actor.suspicion}
          display={`${Math.round(actor.suspicion)} / 100`}
          tone={suspicionTone}
          markers={[
            { value: 22, label: 'Stage 1' },
            { value: 46, label: 'Stage 2' },
            { value: 72, label: 'Stage 3' },
            { value: 100, label: 'Termination' },
          ]}
          note={`Next incident ${formatPct(preview.hazardChance)}`}
        />
        <Meter label="Delivery" value={actor.delivery} display={`${Math.round(actor.delivery)}`} tone="cyan" />

        <div className="stat-grid">
          <Stat label="Employed" value={actor.employedSprints} sub={`${MIN_TENURE_SPRINTS} needed`} tone={actor.employedSprints >= MIN_TENURE_SPRINTS ? 'lime' : 'amber'} />
          <Stat label="Search sprints" value={actor.searchSprints} sub="outside" />
          <Stat label="Hazards" value={Object.values(actor.hazardCounts).reduce((sum, value) => sum + value, 0)} tone="amber" />
          <Stat label="Clean streak" value={actor.recoveryStreak} sub="in a row" tone="cyan" />
        </div>

        <div className="hazard-strip">
          {HAZARD_ORDER.map((kind) => (
            <div key={kind} className="hazard-count">
              <span>{HAZARD_LABELS[kind]}</span>
              <strong>{actor.hazardCounts[kind]}</strong>
            </div>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-head">
          <div>
            <Eyebrow>Escalation</Eyebrow>
            <h3>Where the story is</h3>
          </div>
          <span className="mono-label">{actor.stageSprints} SPRINTS</span>
        </div>
        <StageLadder
          stages={APPLICANT_STAGES}
          current={stage}
          hint={
            actor.pipSprintsLeft !== null
              ? `PIP clock: ${actor.pipSprintsLeft} sprint${actor.pipSprintsLeft === 1 ? '' : 's'} left.`
              : undefined
          }
        />
      </div>
    </>
  );
}

/* ------------------------------------------------------------------------- */
/* Startup                                                                    */
/* ------------------------------------------------------------------------- */

function FounderControls({
  dataset,
  run,
  act,
}: {
  dataset: Dataset;
  run: RunState;
  act: (action: PlayerAction) => void;
}) {
  const actor = run.founder;
  const idea = actor.ideaId ? dataset.ideas.find((candidate) => candidate.idea_id === actor.ideaId) ?? null : null;
  const buildPct = Math.round(actor.build);
  const canLaunch = actor.build >= 50 && !actor.launched;
  const playbooks = actor.launched ? POST_PLAYBOOKS : PRE_PLAYBOOKS;
  const activePlaybook = playbooks.find((playbook) => sameAlloc(playbook.alloc, actor.alloc))?.id ?? null;

  if (!idea) {
    return (
      <div className="panel">
        <div className="panel-head">
          <div>
            <Eyebrow>Pick a wedge</Eyebrow>
            <h3>What are you building?</h3>
          </div>
          <Chip tone="warn">NO PRODUCT</Chip>
        </div>
        <StartupScene />
        <p className="short-line">Pick a channel that does not need charm.</p>
        <div className="idea-grid">
          {dataset.ideas.map((candidate) => (
            <IdeaCard key={candidate.idea_id} idea={candidate} onSelect={(id) => act({ type: 'selectIdea', ideaId: id })} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="panel">
        <div className="panel-head">
          <div>
            <Eyebrow>Current build</Eyebrow>
            <h3>{idea.concept_name}</h3>
          </div>
          <Chip tone={actor.launched ? 'good' : actor.build >= 50 ? 'accent' : 'neutral'}>
            {actor.launched ? 'LIVE' : `${buildPct}%`}
          </Chip>
        </div>
        <StartupScene />

        {!actor.launched ? (
          <>
            <div className="build-track">
              <div className="build-track-head">
                <span className="mono-label">BUILD</span>
                <span className="mono-label">LAUNCH AT 50%</span>
              </div>
              <div className="build-track-bar">
                <div className="build-track-fill" style={{ width: `${actor.build}%` }} />
                <span className="build-track-threshold" style={{ left: '50%' }} />
              </div>
            </div>
            <button type="button" className="btn btn-primary launch-button" disabled={!canLaunch} onClick={() => act({ type: 'launch' })}>
              {canLaunch ? 'Launch now' : `${Math.max(0, 50 - buildPct)}% to launch`} <span className="btn-glyph">→</span>
            </button>
          </>
        ) : (
          <div className="live-metrics">
            <Stat label="Users" value={formatNumber(actor.users)} sub={`${FOUNDER_USER_GOAL} needed`} tone={actor.users > FOUNDER_USER_GOAL ? 'lime' : 'amber'} />
            <Stat label="MRR" value={formatMoney(actor.mrr)} sub={`${formatMoney(FOUNDER_MRR_GOAL)} needed`} tone={actor.mrr > FOUNDER_MRR_GOAL ? 'lime' : 'amber'} />
            <Stat label="Quality" value={founderQuality(actor).toFixed(2)} sub={`activation ${effectiveOnboarding(actor).toFixed(2)}`} tone="cyan" />
          </div>
        )}
      </div>

      <div className="panel">
        <div className="panel-head">
          <div>
            <Eyebrow>Playbook</Eyebrow>
            <h3>Where the two weeks go</h3>
          </div>
          <Chip tone="accent">{actor.alloc.discovery}% discovery</Chip>
        </div>

        <ActionDeck
          options={playbooks.map((playbook) => ({
            value: playbook.id,
            label: playbook.label,
            hint: playbook.hint,
            icon: playbook.icon,
            meta: playbook.meta,
            tone: playbook.tone,
            bar: allocationBar(playbook.alloc),
          }))}
          value={activePlaybook}
          onChange={(value) => {
            const playbook = playbooks.find((entry) => entry.id === value);
            if (playbook) act({ type: 'allocationPreset', value: playbook.alloc });
          }}
        />

        <div className="alloc-key">
          <span><i className="bar-0" />Core {actor.alloc.core}</span>
          <span><i className="bar-1" />Activation {actor.alloc.onboarding}</span>
          <span><i className="bar-2" />Discovery {actor.alloc.discovery}</span>
          <span><i className="bar-3" />Outreach {actor.alloc.outreach}</span>
        </div>

        {actor.launched && !actor.partnerOfferUsed && (
          <div className="partner-offer">
            <span className="partner-icon"><Icon name="partner" size={20} /></span>
            <div>
              <strong>Growth partner</strong>
              <p>15% equity. Great deck. No users.</p>
            </div>
            <button type="button" className="btn btn-danger btn-small" onClick={() => act({ type: 'recruitPartner' })}>
              Take it
            </button>
          </div>
        )}
      </div>
    </>
  );
}

function FounderTelemetry({ dataset, run }: { dataset: Dataset; run: RunState }) {
  const actor = run.founder;
  const preview = previewFounder(run, dataset);
  const stage = Math.min(4, actor.stage);
  const alloc = actor.alloc;
  const quality = founderQuality(actor);
  const activation = effectiveOnboarding(actor);

  return (
    <>
      <div className="panel">
        <div className="panel-head">
          <div>
            <Eyebrow>Startup telemetry</Eyebrow>
            <h3>{actor.launched ? 'Traction' : 'Build'}</h3>
          </div>
          <Chip tone={actor.users >= FOUNDER_USER_GOAL && actor.mrr >= FOUNDER_MRR_GOAL ? 'good' : actor.stage >= 2 ? 'warn' : 'neutral'}>
            {FOUNDER_STAGES[stage]?.short ?? 'N/A'}
          </Chip>
        </div>

        {actor.launched ? (
          <>
            <Meter
              label="Active users"
              value={actor.users}
              max={150}
              display={`${formatNumber(actor.users)} / ${FOUNDER_USER_GOAL}`}
              tone={actor.users > FOUNDER_USER_GOAL ? 'lime' : 'amber'}
              markers={[{ value: FOUNDER_USER_GOAL, label: 'Victory threshold' }]}
            />
            <Meter
              label="MRR"
              value={actor.mrr}
              max={2000}
              display={`${formatMoney(actor.mrr)} / ${formatMoney(FOUNDER_MRR_GOAL)}`}
              tone={actor.mrr > FOUNDER_MRR_GOAL ? 'lime' : 'amber'}
              markers={[{ value: FOUNDER_MRR_GOAL, label: 'Victory threshold' }]}
            />
            <div className="stat-grid">
              <Stat label="Next users" value={preview.projectedUsers} sub={`${preview.projectedUsers >= actor.users ? '+' : ''}${preview.projectedUsers - Math.round(actor.users)}`} tone={preview.projectedUsers >= actor.users ? 'lime' : 'red'} />
              <Stat label="Churn" value={formatPct(preview.churnRate)} sub="per sprint" tone={preview.churnRate > 0.1 ? 'red' : 'amber'} />
              <Stat label="Acquisition" value={preview.power.toFixed(1)} sub="before noise" tone="cyan" />
              <Stat label="Discovery" value={Math.round(actor.discoveryStock)} sub={`×${preview.stockFactor.toFixed(2)}`} tone="amber" />
            </div>
            <div className="asset-bars">
              <SimpleBar label="Quality" value={quality * 100} max={100} suffix="%" tone={quality < 0.7 ? 'red' : 'cyan'} />
              <SimpleBar label="Activation" value={activation * 100} max={100} suffix="%" tone={activation < 0.7 ? 'red' : 'lime'} />
              <SimpleBar label="Hype" value={actor.hype} max={100} suffix="%" tone="amber" />
            </div>
          </>
        ) : (
          <>
            <Meter label="Build" value={actor.build} display={`${Math.round(actor.build)}%`} tone="cyan" markers={[{ value: 50, label: 'Launch floor' }]} />
            <Meter label="Onboarding" value={actor.onboarding} display={`${Math.round(actor.onboarding)}%`} tone="lime" />
            <div className="stat-grid">
              <Stat label="Audience" value={Math.round(actor.audience)} tone="amber" />
              <Stat label="Hype" value={Math.round(actor.hype)} tone="amber" />
              <Stat label="Quality" value={quality.toFixed(2)} tone="cyan" />
              <Stat label="Luck" value={`×${actor.marketLuck.toFixed(2)}`} sub="fixed" tone="neutral" />
            </div>
          </>
        )}

        <div className="allocation-strip">
          {(
            [
              ['core', 'CORE', alloc.core, 'cyan'],
              ['onboarding', 'ACTIVATE', alloc.onboarding, 'lime'],
              ['discovery', 'DISCOVERY', alloc.discovery, 'amber'],
              ['outreach', 'OUTREACH', alloc.outreach, 'red'],
            ] as const
          ).map(([key, label, value, tone]) => (
            <div key={key} className="allocation-cell">
              <span className={cx('allocation-dot', `tone-${tone}`)} />
              <span className="mono-label">{label}</span>
              <strong>{value}%</strong>
            </div>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-head">
          <div>
            <Eyebrow>Startup ladder</Eyebrow>
            <h3>The shape of the failure</h3>
          </div>
          <span className="mono-label">{actor.sprintsSinceLaunch} LIVE</span>
        </div>
        <StageLadder
          stages={FOUNDER_STAGES}
          current={stage}
          hint={actor.partner.status === 'ACTIVE' ? `Partner penalty: ${actor.partner.sprintsLeft} sprints.` : undefined}
        />
      </div>
    </>
  );
}

/* ------------------------------------------------------------------------- */
/* Rival / counterfactual                                                     */
/* ------------------------------------------------------------------------- */

function RivalCard({ dataset, run }: { dataset: Dataset; run: RunState }) {
  const rivalIsStartup = run.config.playerTrack === 'APPLICANT';

  return (
    <div className="panel rival-panel">
      <div className="panel-head">
        <div>
          <Eyebrow>Other path</Eyebrow>
          <h3>{rivalIsStartup ? TRACK_TITLE.FOUNDER : TRACK_TITLE.APPLICANT}</h3>
        </div>
        <Chip tone="neutral">AUTO</Chip>
      </div>

      {rivalIsStartup ? (
        <div className="rival-metrics">
          <Stat label="Build" value={`${Math.round(run.founder.build)}%`} sub={run.founder.launched ? `S${run.founder.launchSprint}` : 'not live'} tone="cyan" />
          <Stat label="Users" value={Math.round(run.founder.users)} sub={formatMoney(run.founder.mrr)} tone={run.founder.users >= FOUNDER_USER_GOAL ? 'lime' : 'amber'} />
          <Stat label="Stage" value={run.founder.stage} sub={FOUNDER_STAGES[Math.min(4, run.founder.stage)]?.short} tone={run.founder.stage >= 2 ? 'warn' : 'neutral'} />
        </div>
      ) : (
        <div className="rival-metrics">
          <Stat label="Employment" value={run.applicant.jobId ? 'Employed' : 'Searching'} sub={run.applicant.jobId ? jobTitle(dataset, run.applicant.jobId) : 'no offer'} tone={run.applicant.jobId ? 'lime' : 'amber'} />
          <Stat label="Stage" value={run.applicant.stage} sub={APPLICANT_STAGES[Math.min(4, run.applicant.stage)]?.short} tone={run.applicant.stage >= 3 ? 'red' : run.applicant.stage >= 2 ? 'warn' : 'neutral'} />
          <Stat label="Suspicion" value={Math.round(run.applicant.suspicion)} sub={`${run.applicant.employedSprints} employed`} tone={run.applicant.suspicion >= 72 ? 'red' : 'amber'} />
        </div>
      )}
      <p className="rival-note">Fixed policy. No adaptation. You only have to outlive it.</p>
    </div>
  );
}

/* ------------------------------------------------------------------------- */
/* Sprint result                                                              */
/* ------------------------------------------------------------------------- */

type DeltaTone = 'lime' | 'red' | 'amber' | 'cyan' | 'muted';

interface SprintFlash {
  sprint: number;
  track: Track;
  kicker: string;
  headline: string;
  tone: 'good' | 'warn' | 'bad' | 'neutral';
  deltas: Array<{ label: string; value: string; tone: DeltaTone }>;
  event: SimEvent | null;
  contract: {
    label: string;
    reward: string;
    met: boolean;
    momentum: number;
    milestone: boolean;
    milestoneBonus: string;
    nextLabel: string | null;
  } | null;
}

const MOMENTUM_BONUS_COPY: Record<Track, string> = {
  APPLICANT: '−1 suspicion, +1 delivery',
  FOUNDER: '+1 activation, +1 hype',
};

function buildSprintFlash(before: RunState, after: RunState): SprintFlash {
  const sprint = after.lastResolvedSprint;
  const contract = before.contract ?? contractFor(before);
  const contractMetFlag = contract ? contractMet(contract, after) : false;
  const nextContract = after.outcome ? null : after.contract ?? contractFor(after);
  const playerEvents = after.events.filter(
    (event) => event.sprint === sprint && event.actor === 'player' && event.kind !== 'contract',
  );
  const event = playerEvents.find((entry) => entry.tone === 'bad') ?? playerEvents.find((entry) => entry.tone === 'good') ?? playerEvents[0] ?? null;
  const track = after.config.playerTrack;
  const milestone = contractMetFlag && (MOMENTUM_MILESTONES as readonly number[]).includes(after.momentum ?? 0);
  const contractFlash = contract
    ? {
        label: contract.label,
        reward: contract.rewardLabel,
        met: contractMetFlag,
        momentum: after.momentum ?? 0,
        milestone,
        milestoneBonus: MOMENTUM_BONUS_COPY[track],
        nextLabel: nextContract?.label ?? null,
      }
    : null;

  if (track === 'APPLICANT') {
    const prev = before.applicant;
    const next = after.applicant;
    const startOffers = contract?.baseline.offers ?? prev.offers.length;
    const suspicion = Math.round(next.suspicion - prev.suspicion);
    const delivery = Math.round(next.delivery - prev.delivery);
    const stageUp = next.stage > prev.stage;
    const stageDown = next.stage < prev.stage;
    const fallback = stageUp
      ? APPLICANT_STAGES[Math.min(4, next.stage)].name
      : stageDown
        ? 'Stage down'
        : event?.title ?? (contractMetFlag ? `Contract cleared: ${contract?.label ?? 'objective'}` : 'Two weeks logged.');
    return {
      sprint,
      track,
      kicker: `Sprint resolved · ${TRACK_LABEL[track]}`,
      headline: fallback,
      tone: stageUp ? 'bad' : stageDown ? 'good' : contractMetFlag ? 'good' : (event?.tone ?? 'neutral'),
      deltas: [
        { label: 'SUSPICION', value: signed(suspicion), tone: suspicion > 0 ? 'red' : suspicion < 0 ? 'lime' : 'muted' },
        { label: 'DELIVERY', value: signed(delivery), tone: delivery > 0 ? 'lime' : delivery < 0 ? 'red' : 'muted' },
        { label: 'STAGE', value: `S${next.stage}`, tone: next.stage >= 3 ? 'red' : next.stage >= 2 ? 'amber' : 'lime' },
        { label: 'OFFERS', value: signed(next.offers.length - startOffers), tone: next.offers.length > startOffers ? 'cyan' : 'muted' },
      ],
      event,
      contract: contractFlash,
    };
  }

  const prev = before.founder;
  const next = after.founder;
  const users = Math.round(next.users - prev.users);
  const mrr = Math.round(next.mrr - prev.mrr);
  const build = Math.round(next.build - prev.build);
  const launched = !prev.launched && next.launched;
  return {
    sprint,
    track,
    kicker: `Sprint resolved · ${TRACK_LABEL[track]}`,
    headline: launched
      ? 'Launched.'
      : users > 0
        ? `+${users} users`
        : event?.title ?? (contractMetFlag ? `Contract cleared: ${contract?.label ?? 'objective'}` : `${Math.round(next.build)}% built`),
    tone: launched ? 'warn' : users > 0 ? 'good' : contractMetFlag ? 'good' : (event?.tone ?? 'neutral'),
    deltas: [
      { label: 'USERS', value: signed(users), tone: users > 0 ? 'lime' : users < 0 ? 'red' : 'muted' },
      { label: 'MRR', value: mrr === 0 ? '—' : `${mrr > 0 ? '+' : '−'}$${Math.abs(mrr)}`, tone: mrr > 0 ? 'lime' : mrr < 0 ? 'red' : 'muted' },
      { label: 'BUILD', value: `${build > 0 ? '+' : build < 0 ? '−' : ''}${Math.abs(build)}%`, tone: build > 0 ? 'cyan' : 'muted' },
      { label: 'STAGE', value: `S${next.stage}`, tone: next.stage >= 3 ? 'red' : next.stage >= 2 ? 'amber' : 'lime' },
    ],
    event,
    contract: contractFlash,
  };
}

function allocationBar(alloc: FounderAllocation): [number, number, number, number] {
  return [alloc.core, alloc.onboarding, alloc.discovery, alloc.outreach];
}

function sameAlloc(a: FounderAllocation, b: FounderAllocation): boolean {
  return a.core === b.core && a.onboarding === b.onboarding && a.discovery === b.discovery && a.outreach === b.outreach;
}

function closest(values: number[], target: number): number {
  return values.reduce((best, value) => (Math.abs(value - target) < Math.abs(best - target) ? value : best), values[0]);
}

function signed(value: number): string {
  if (value === 0) return '0';
  return `${value > 0 ? '+' : '−'}${Math.abs(value)}`;
}

function jobTitle(dataset: Dataset, jobId: string): string {
  return dataset.jobs.find((job) => job.jd_id === jobId)?.title ?? 'Undisclosed role';
}
