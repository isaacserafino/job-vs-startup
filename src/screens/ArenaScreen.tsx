import { useEffect, useRef, useState } from 'react';
import type { Dataset, RunState } from '../domain/types';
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
  previewApplicant,
  previewFounder,
  resolveSprint,
  suggestedStance,
  type PlayerAction,
} from '../domain/engine';
import { channelFit, effectiveOnboarding, founderQuality, HAZARD_ORDER, jobCleanliness, jobRisk } from '../domain/metrics';
import { cx, formatMoney, formatNumber, formatPct, seedLabel } from '../lib/format';
import { playLose, playResolve, playStageDown, playStageUp, playWin } from '../lib/sound';
import { EventFeed } from '../components/EventFeed';
import { IdeaCard } from '../components/IdeaCard';
import { JobCard } from '../components/JobCard';
import {
  Callout,
  Chip,
  EmptyState,
  Eyebrow,
  Icon,
  Meter,
  Segmented,
  SimpleBar,
  Slider,
  StageLadder,
  Stat,
} from '../components/ui';

/**
 * The arena is the only screen where the clock moves. Every mutation goes
 * through the pure engine; this component is a view over serializable state.
 */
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
      onRunChange(resolveSprint(prepared, dataset));
    }, 620);
    return () => window.clearTimeout(timer);
  }, [auto, dataset, onRunChange, run]);

  function act(action: PlayerAction) {
    onRunChange(applyPlayerAction(run, action, dataset));
  }

  function advance() {
    if (!resolution.ok) return;
    playResolve();
    onRunChange(resolveSprint(run, dataset));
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
          <span className="arena-seed">
            <Icon name="seed" size={12} /> {seedLabel(run.config.seed)} ·{' '}
            {track === 'APPLICANT' ? 'APPLICANT' : 'FOUNDER'}
          </span>
          <span className="arena-note">{status.note}</span>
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
          <Icon name="setup" size={16} /> Decide
        </button>
        <button
          type="button"
          className={cx('arena-tab', pane === 'status' && 'is-active')}
          onClick={() => setPane('status')}
          aria-pressed={pane === 'status'}
        >
          <Icon name="report" size={16} /> Status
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
            <div className="panel panel-quiet">
              <Eyebrow>Determinism</Eyebrow>
              <p className="field-note">
                Sprint {run.outcome ? run.lastResolvedSprint : run.sprint} is already hashed from seed{' '}
                {seedLabel(run.config.seed)}. Changing a control changes the policy, not the dice. Replaying the same
                decisions reproduces this run exactly.
              </p>
            </div>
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
          onClick={() => setAuto((value) => !value)}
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
            <p className="outcome-detail">{run.outcome.detail}</p>
            <div className="outcome-meta">
              <span>
                <span className="mono-label">TRACK</span>
                {run.outcome.playerTrack === 'APPLICANT' ? 'Applicant' : 'Founder'}
              </span>
              <span>
                <span className="mono-label">SEED</span>
                {seedLabel(run.config.seed)}
              </span>
              <span>
                <span className="mono-label">VERDICT</span>
                {run.outcome.kind.replaceAll('_', ' ')}
              </span>
            </div>
            <div className="outcome-actions">
              <button type="button" className="btn btn-primary" onClick={onOpenReport}>
                Open diagnostic report <span className="btn-glyph">→</span>
              </button>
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

function arenaStatus(run: RunState): { label: string; tone: 'neutral' | 'good' | 'warn' | 'bad' | 'accent'; note: string } {
  if (run.outcome) {
    return {
      label: run.outcome.win ? 'RUN WON' : 'RUN FAILED',
      tone: run.outcome.win ? 'good' : 'bad',
      note: run.outcome.headline,
    };
  }
  if (run.config.playerTrack === 'APPLICANT') {
    const actor = run.applicant;
    if (actor.jobId) {
      return { label: `EMPLOYED · STAGE ${actor.stage}`, tone: actor.stage >= 3 ? 'bad' : actor.stage >= 2 ? 'warn' : 'good', note: actor.lastNote };
    }
    return { label: 'SEARCHING', tone: 'warn', note: actor.lastNote };
  }
  const actor = run.founder;
  if (!actor.ideaId) return { label: 'NO PROJECT', tone: 'warn', note: actor.lastNote };
  if (!actor.launched) {
    return {
      label: `BUILDING · ${Math.round(actor.build)}%`,
      tone: actor.build >= 50 ? 'accent' : 'neutral',
      note: actor.lastNote,
    };
  }
  return {
    label: `LIVE · ${Math.round(actor.users)} USERS`,
    tone: actor.users >= FOUNDER_USER_GOAL ? 'good' : 'warn',
    note: actor.lastNote,
  };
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
  const deliveryPrefix = preview.deliveryDrift >= 0 ? '+' : '';

  const filterControl = (label: string) => (
    <Slider
      label={label}
      value={actor.rigor}
      min={0}
      max={100}
      onChange={(value) => act({ type: 'rigor', value })}
      minLabel="Volume · messy"
      maxLabel="Selective · thin"
      hint={
        <>
          Eligible pool: <strong>{preview.eligible}</strong> of {dataset.jobs.length} roles. New pipeline each
          sprint: <strong>{formatPct(pipelineChance)}</strong>. Rigor buys cleaner rooms and fewer offers.
        </>
      }
    />
  );

  const postureControls = (
    <>
      <Segmented
        label="Workplace posture"
        value={actor.posture}
        columns={2}
        onChange={(value) => act({ type: 'posture', value })}
        options={[
          { value: 'LITERAL', label: 'Literal', hint: 'Answer the actual question. Ship the actual ticket.' },
          { value: 'CONTAINMENT', label: 'Containment', hint: 'Assume every meeting is political weather.' },
        ]}
      />

      <Segmented
        label="Clarification posture"
        value={actor.probing}
        columns={2}
        onChange={(value) => act({ type: 'probing', value })}
        options={[
          { value: 'PASSIVE', label: 'Passive', hint: 'Read the room. Say less. Let ambiguity resolve itself.' },
          { value: 'ACTIVE', label: 'Active', hint: 'Ask what they mean. This is interpreted as a challenge.' },
        ]}
      />
    </>
  );

  if (job) {
    return (
      <>
        <div className="panel">
          <div className="panel-head">
            <div>
              <Eyebrow>Current role</Eyebrow>
              <h3>Sprint focus</h3>
            </div>
            <Chip tone={jobRisk(job) > 0.6 ? 'bad' : jobRisk(job) > 0.42 ? 'warn' : 'good'}>{preview.band}</Chip>
          </div>
          <JobCard job={job} mode="dossier" />

          <Segmented
            label="How the next two weeks are spent"
            value={stance}
            columns={2}
            onChange={(value) => act({ type: 'stance', value })}
            options={APPLICANT_STANCES.map((entry) => ({
              value: entry.value,
              label: entry.label,
              hint: entry.hint,
            }))}
          />

          <p className="field-note">
            Focus applies to the next resolved sprint. Delivery buys tolerance; suspicion still escalates.
            {suggested !== stance && (
              <>
                {' '}
                <button type="button" className="text-button" onClick={() => act({ type: 'stance', value: suggested })}>
                  Use suggested focus: {APPLICANT_STANCES.find((entry) => entry.value === suggested)?.label ?? suggested}
                </button>
              </>
            )}
          </p>

          <div className="strategy-readout">
            <div>
              <span className="mono-label">INCIDENT CHANCE</span>
              <strong>{formatPct(preview.hazardChance)}</strong>
            </div>
            <div>
              <span className="mono-label">DELIVERY / SPRINT</span>
              <strong>
                {deliveryPrefix}
                {preview.deliveryDrift.toFixed(1)}
              </strong>
            </div>
            <div>
              <span className="mono-label">SUSPICION GAIN</span>
              <strong>×{preview.suspicionScale.toFixed(2)}</strong>
            </div>
          </div>

          <div className="current-role-foot">
            <span className="mono-label">
              EMPLOYED {actor.employedSprints} SPRINT{actor.employedSprints === 1 ? '' : 'S'} · MINIMUM {MIN_TENURE_SPRINTS}
            </span>
            {confirmResign ? (
              <span className="confirm-row">
                <span>Resign and reset the stage? You keep the time cost.</span>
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
                Resign →
              </button>
            )}
          </div>
        </div>

        <div className="panel">
          <div className="panel-head">
            <div>
              <Eyebrow>Conduct and search</Eyebrow>
              <h3>How you handle the room</h3>
            </div>
            <Chip tone="neutral">FILTER STANDBY</Chip>
          </div>

          {postureControls}

          <p className="field-note">
            Posture still governs hazards inside this job. The JD filter is dormant until you resign; it shapes the
            next pipeline, not this one.
          </p>

          {filterControl('JD filter rigor (next search)')}
        </div>
      </>
    );
  }

  return (
    <>
      <div className="panel">
        <div className="panel-head">
          <div>
            <Eyebrow>Applicant controls</Eyebrow>
            <h3>Filter and posture</h3>
          </div>
          <Chip tone="neutral">STAGE {actor.stage}</Chip>
        </div>

        {filterControl('JD filter rigor')}
        {postureControls}

        <div className="strategy-readout">
          <div>
            <span className="mono-label">ELIGIBLE POOL</span>
            <strong>{preview.eligible}</strong>
          </div>
          <div>
            <span className="mono-label">PIPELINE CHANCE</span>
            <strong>{formatPct(pipelineChance)}</strong>
          </div>
          <div>
            <span className="mono-label">OFFERS LIVE</span>
            <strong>{offers.length}</strong>
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-head">
          <div>
            <Eyebrow>Search pipeline</Eyebrow>
            <h3>{offers.length ? `${offers.length} offer${offers.length === 1 ? '' : 's'} on the table` : 'No offers this sprint'}</h3>
          </div>
          <Chip tone={offers.length ? 'accent' : 'warn'}>{offers.length} LIVE</Chip>
        </div>
        {offers.length === 0 ? (
          <EmptyState title="The pipeline returned nothing.">
            A narrow filter is not free. Resolve the sprint to reroll the pipeline, or lower rigor so more roles
            reach you. Every offer is a two-week commitment.
          </EmptyState>
        ) : (
          <div className="offer-list">
            {offers.map((offer) => (
              <JobCard key={offer.jd_id} job={offer} onAccept={(id) => act({ type: 'acceptOffer', jobId: id })} />
            ))}
          </div>
        )}
        <p className="field-note">
          Offer discovery is probabilistically favored toward high-bureaucracy roles at low rigor. The filter is
          the only lever between you and the room.
        </p>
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
            <Eyebrow>Telemetry</Eyebrow>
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
          note={`Current role risk ${formatPct(preview.risk)} · next-sprint incident chance ${formatPct(preview.hazardChance)}`}
        />
        <Meter
          label="Delivery capital (buys tolerance)"
          value={actor.delivery}
          display={`${Math.round(actor.delivery)}`}
          tone="cyan"
          note="Delivery rises with shipping and falls with stage. It buys a thinner margin, not immunity."
        />

        <div className="stat-grid">
          <Stat label="Employed sprints" value={actor.employedSprints} sub={`${MIN_TENURE_SPRINTS} needed for the win`} tone={actor.employedSprints >= MIN_TENURE_SPRINTS ? 'lime' : 'amber'} />
          <Stat label="Search sprints" value={actor.searchSprints} sub="time already spent outside" />
          <Stat label="Hazards logged" value={Object.values(actor.hazardCounts).reduce((sum, value) => sum + value, 0)} sub="across all categories" tone="amber" />
          <Stat label="Recovery streak" value={actor.recoveryStreak} sub="clean sprints in a row" tone="cyan" />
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
            <Eyebrow>Escalation ladder</Eyebrow>
            <h3>Where the story is</h3>
          </div>
          <span className="mono-label">{actor.stageSprints} SPRINTS AT STAGE</span>
        </div>
        <StageLadder
          stages={APPLICANT_STAGES}
          current={stage}
          hint={
            actor.pipSprintsLeft !== null
              ? `PIP clock: ${actor.pipSprintsLeft} sprint${actor.pipSprintsLeft === 1 ? '' : 's'} left to reach a safe suspicion band.`
              : 'Stage 3 starts a four-sprint PIP clock. Exiting it without lowering suspicion is a termination.'
          }
        />
      </div>
    </>
  );
}

/* ------------------------------------------------------------------------- */
/* Founder                                                                    */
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
  const alloc = actor.alloc;

  if (!idea) {
    return (
      <div className="panel">
        <div className="panel-head">
          <div>
            <Eyebrow>Founder controls</Eyebrow>
            <h3>Select the build</h3>
          </div>
          <Chip tone="warn">NO PRODUCT</Chip>
        </div>
        <Callout tone="warn" title="The market does not pre-order">
          The technical execution is solved. Pick a product whose discovery channel does not require you to be
          liked. Hover the flags; they are the actual difficulty settings.
        </Callout>
        <div className="idea-grid">
          {dataset.ideas.map((candidate) => (
            <IdeaCard
              key={candidate.idea_id}
              idea={candidate}
              onSelect={(id) => act({ type: 'selectIdea', ideaId: id })}
            />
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
            {actor.launched ? 'LIVE' : `${buildPct}% BUILT`}
          </Chip>
        </div>

        <div className="build-track">
          <div className="build-track-head">
            <span className="mono-label">BUILD PROGRESS</span>
            <span className="mono-label">LAUNCH AT 50%</span>
          </div>
          <div className="build-track-bar">
            <div className="build-track-fill" style={{ width: `${actor.build}%` }} />
            <span className="build-track-threshold" style={{ left: '50%' }} />
          </div>
        </div>

        {!actor.launched ? (
          <div className="launch-block">
            <div>
              <span className="mono-label">LAUNCH DECISION</span>
              <p className="field-note">
                Launch when build reaches 50. Waiting buys quality and activation; launching later leaves fewer
                sprints for passive discovery to compound.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!canLaunch}
              onClick={() => act({ type: 'launch' })}
            >
              Launch now <span className="btn-glyph">→</span>
            </button>
            {!canLaunch && <span className="mono-label">{50 - Math.min(50, buildPct)} points to minimum</span>}
          </div>
        ) : (
          <div className="live-strip">
            <span>
              <span className="mono-label">LAUNCHED</span>
              S{actor.launchSprint}
            </span>
            <span>
              <span className="mono-label">MARKET LUCK</span>
              ×{actor.marketLuck.toFixed(2)}
            </span>
            <span>
              <span className="mono-label">PARTNER</span>
              {actor.partner.status}
            </span>
          </div>
        )}
      </div>

      <div className="panel">
        <div className="panel-head">
          <div>
            <Eyebrow>Allocation</Eyebrow>
            <h3>Where the two weeks go</h3>
          </div>
          <Chip tone="accent">{alloc.core + alloc.onboarding + alloc.discovery + alloc.outreach}% committed</Chip>
        </div>

        <Slider
          label="Core / quality"
          value={alloc.core}
          onChange={(value) => act({ type: 'allocation', key: 'core', value })}
          accent="cyan"
          hint={actor.launched ? 'Maintains the product. Below ~22%, quality erodes and churn rises.' : 'Ships the build. The fastest route to launch.'}
        />
        <Slider
          label="Onboarding / activation"
          value={alloc.onboarding}
          onChange={(value) => act({ type: 'allocation', key: 'onboarding', value })}
          accent="lime"
          hint={actor.launched ? 'Maintains activation. Starving it raises churn and discounts every acquired user.' : 'Builds activation before launch. Cheap users who never activate are not users.'}
        />
        <Slider
          label="Passive discovery"
          value={alloc.discovery}
          onChange={(value) => act({ type: 'allocation', key: 'discovery', value })}
          accent="amber"
          hint="Compounds as a stock. This is the only channel that does not require persuasion."
        />
        <Slider
          label="Outreach / hype"
          value={alloc.outreach}
          onChange={(value) => act({ type: 'allocation', key: 'outreach', value })}
          accent="red"
          hint="Produces warm words, not retained users. Hype inflates the launch and then decays."
        />

        {actor.launched && !actor.partnerOfferUsed && (
          <div className="partner-offer">
            <div>
              <span className="mono-label">ONE-TIME OFFER</span>
              <p>
                A growth partner offers to “own distribution” for 15% equity. Their calendar is full; their Notion
                page is immaculate.
              </p>
            </div>
            <button type="button" className="btn btn-danger" onClick={() => act({ type: 'recruitPartner' })}>
              Give away 15% <span className="btn-glyph">→</span>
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
            <Eyebrow>Telemetry</Eyebrow>
            <h3>{actor.launched ? 'Traction instrument' : 'Build instrument'}</h3>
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
              label="Monthly recurring revenue"
              value={actor.mrr}
              max={2000}
              display={`${formatMoney(actor.mrr)} / ${formatMoney(FOUNDER_MRR_GOAL)}`}
              tone={actor.mrr > FOUNDER_MRR_GOAL ? 'lime' : 'amber'}
              markers={[{ value: FOUNDER_MRR_GOAL, label: 'Victory threshold' }]}
            />
            <div className="stat-grid">
              <Stat label="Next sprint users" value={preview.projectedUsers} sub={`${preview.projectedUsers >= actor.users ? '+' : ''}${preview.projectedUsers - Math.round(actor.users)} projected`} tone={preview.projectedUsers >= actor.users ? 'lime' : 'red'} />
              <Stat label="Churn rate" value={formatPct(preview.churnRate)} sub="per sprint, on active users" tone={preview.churnRate > 0.1 ? 'red' : 'amber'} />
              <Stat label="Acquisition power" value={preview.power.toFixed(1)} sub="before market noise" tone="cyan" />
              <Stat label="Discovery stock" value={Math.round(actor.discoveryStock)} sub={`factor ×${preview.stockFactor.toFixed(2)}`} tone="amber" />
            </div>
            <div className="asset-bars">
              <SimpleBar label="Product quality" value={quality * 100} max={100} suffix="%" tone={quality < 0.7 ? 'red' : 'cyan'} />
              <SimpleBar label="Effective activation" value={activation * 100} max={100} suffix="%" tone={activation < 0.7 ? 'red' : 'lime'} />
              <SimpleBar label="Hype (decays)" value={actor.hype} max={100} suffix="%" tone="amber" />
            </div>
          </>
        ) : (
          <>
            <Meter label="Build" value={actor.build} display={`${Math.round(actor.build)}%`} tone="cyan" markers={[{ value: 50, label: 'Launch floor' }]} />
            <Meter label="Onboarding readiness" value={actor.onboarding} display={`${Math.round(actor.onboarding)}%`} tone="lime" />
            <div className="stat-grid">
              <Stat label="Pre-launch audience" value={Math.round(actor.audience)} sub="compounds only after launch" tone="amber" />
              <Stat label="Hype" value={Math.round(actor.hype)} sub="converts to launch-day tourists" tone="amber" />
              <Stat label="Quality" value={quality.toFixed(2)} sub="set by build + activation" tone="cyan" />
              <Stat label="Market luck" value={`×${actor.marketLuck.toFixed(2)}`} sub="fixed for the entire seed" tone="neutral" />
            </div>
            <Callout tone="neutral" title="Build is the easy part">
              Spending everything on core ships fastest. Spending everything on discovery builds an audience with
              nothing to activate. The clock is the constraint, not the code.
            </Callout>
          </>
        )}

        <div className="allocation-strip">
          {(
            [
              ['core', 'CORE', alloc.core, 'cyan'],
              ['onboarding', 'ONBOARD', alloc.onboarding, 'lime'],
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
            <Eyebrow>Founder ladder</Eyebrow>
            <h3>The shape of the failure</h3>
          </div>
          <span className="mono-label">{actor.sprintsSinceLaunch} SPRINTS LIVE</span>
        </div>
        <StageLadder
          stages={FOUNDER_STAGES}
          current={stage}
          hint={
            actor.partner.status === 'ACTIVE'
              ? `Partner active: discovery output penalized until the equity story concludes (${actor.partner.sprintsLeft} sprints).`
              : 'Stage 2 is the launch void. Stage 3 is the partner trap. Stage 4 is a clean product with no market.'
          }
        />
      </div>
    </>
  );
}

/* ------------------------------------------------------------------------- */
/* Rival / counterfactual                                                     */
/* ------------------------------------------------------------------------- */

function RivalCard({ dataset, run }: { dataset: Dataset; run: RunState }) {
  const rivalIsFounder = run.config.playerTrack === 'APPLICANT';
  const note = run.rivalDoctrine.note;

  return (
    <div className="panel rival-panel">
      <div className="panel-head">
        <div>
          <Eyebrow>Counterfactual</Eyebrow>
          <h3>{rivalIsFounder ? 'The founder you did not become' : 'The applicant you did not become'}</h3>
        </div>
        <Chip tone="neutral">AUTONOMOUS</Chip>
      </div>

      {rivalIsFounder ? (
        <>
          <div className="rival-metrics">
            <Stat label="Build" value={`${Math.round(run.founder.build)}%`} sub={run.founder.launched ? `launched S${run.founder.launchSprint}` : 'not launched'} tone="cyan" />
            <Stat label="Active users" value={Math.round(run.founder.users)} sub={`${formatMoney(run.founder.mrr)} MRR`} tone={run.founder.users >= FOUNDER_USER_GOAL ? 'lime' : 'amber'} />
            <Stat label="Founder stage" value={run.founder.stage} sub={FOUNDER_STAGES[Math.min(4, run.founder.stage)]?.short} tone={run.founder.stage >= 2 ? 'warn' : 'neutral'} />
          </div>
        </>
      ) : (
        <>
          <div className="rival-metrics">
            <Stat label="Employment" value={run.applicant.jobId ? 'Employed' : 'Searching'} sub={run.applicant.jobId ? jobTitle(dataset, run.applicant.jobId) : 'pipeline open'} tone={run.applicant.jobId ? 'lime' : 'amber'} />
            <Stat label="Stage" value={run.applicant.stage} sub={APPLICANT_STAGES[Math.min(4, run.applicant.stage)]?.short} tone={run.applicant.stage >= 3 ? 'red' : run.applicant.stage >= 2 ? 'warn' : 'neutral'} />
            <Stat label="Suspicion" value={Math.round(run.applicant.suspicion)} sub={`${run.applicant.employedSprints} employed sprints`} tone={run.applicant.suspicion >= 72 ? 'red' : 'amber'} />
          </div>
        </>
      )}

      <p className="rival-note">{note}</p>
      <p className="field-note">
        The opposite track uses a fixed, competent doctrine. It does not adapt to your choices. The comparison is the
        experiment.
      </p>
    </div>
  );
}

function jobTitle(dataset: Dataset, jobId: string): string {
  return dataset.jobs.find((job) => job.jd_id === jobId)?.title ?? 'Undisclosed role';
}
