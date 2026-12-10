import { useEffect, useState } from 'react';
import type { Dataset, RunState, Track } from '../domain/types';
import {
  APPLICANT_STAGES,
  FOUNDER_STAGES,
  FOUNDER_MRR_GOAL,
  FOUNDER_USER_GOAL,
  MIN_TENURE_SPRINTS,
  TOTAL_SPRINTS,
} from '../domain/types';
import { computeSensitivity, type SensitivityCell, type SensitivityReport, type SensitivityTrack } from '../domain/sensitivity';
import { effectiveOnboarding, founderQuality } from '../domain/metrics';
import { downloadFile, formatMoney, formatNumber, formatPct, seedLabel, cx } from '../lib/format';
import { SensitivityHeatmap } from '../components/SensitivityHeatmap';
import { TimelineChart } from '../components/TimelineChart';
import { EventFeed } from '../components/EventFeed';
import { Callout, Chip, Eyebrow, Stat } from '../components/ui';

/** Post-run diagnostic. Two tracks, one deterministic replay, then a sweep. */
export function ReportScreen({
  dataset,
  run,
  onBackToArena,
  onNewRun,
  onOpenData,
  onExportRun,
}: {
  dataset: Dataset;
  run: RunState;
  onBackToArena: () => void;
  onNewRun: () => void;
  onOpenData: () => void;
  onExportRun: () => void;
}) {
  const [sensitivity, setSensitivity] = useState<SensitivityReport | null>(null);
  const [labOpened, setLabOpened] = useState(false);
  const [chartTrack, setChartTrack] = useState<Track>(run.config.playerTrack);

  useEffect(() => {
    if (!labOpened || sensitivity) return;
    let canceled = false;
    const timer = window.setTimeout(() => {
      if (canceled) return;
      setSensitivity(computeSensitivity(dataset));
    }, 40);
    return () => {
      canceled = true;
      window.clearTimeout(timer);
    };
  }, [dataset, labOpened, sensitivity]);

  const outcome = run.outcome;
  const playerApplicant = run.config.playerTrack === 'APPLICANT';
  const applicantStage = APPLICANT_STAGES[Math.min(4, run.applicant.stage)];
  const founderStage = FOUNDER_STAGES[Math.min(4, run.founder.stage)];

  const applicantCell = sensitivity
    ? sensitivity.applicant.cells.find(
        (cell) =>
          cell.rowKey === String(Math.round(run.applicant.rigor / 20) * 20) &&
          cell.colKey ===
            `${run.applicant.posture === 'CONTAINMENT' ? 'contain' : 'literal'}-${
              run.applicant.probing === 'PASSIVE' ? 'passive' : 'active'
            }`,
      )
    : undefined;
  const founderCell = sensitivity
    ? sensitivity.founder.cells.find(
        (cell) =>
          cell.colKey === run.founder.ideaId &&
          cell.rowKey === String(nearest([10, 20, 30, 40, 50, 60], run.founder.alloc.discovery)),
      )
    : undefined;

  return (
    <main className="screen report-screen">
      <header className={cx('report-hero', outcome?.win ? 'is-win' : 'is-loss')}>
        <div className="report-hero-main">
          <Eyebrow>
            Diagnostic report · {outcome ? `verdict in sprint ${outcome.sprint}` : 'run in progress'} · seed{' '}
            {seedLabel(run.config.seed)}
          </Eyebrow>
          <div className="report-title-row">
            <span className={cx('report-grade', `grade-${outcome?.grade ?? 'F'}`)}>{outcome?.grade ?? '—'}</span>
            <div>
              <h1>{outcome?.title ?? 'IN PROGRESS'}</h1>
              <p className="report-headline">{outcome?.headline ?? 'Finish the run to seal a verdict.'}</p>
            </div>
          </div>
          <p className="report-detail">
            {outcome?.detail ??
              `You are at sprint ${run.sprint} of ${TOTAL_SPRINTS}. The final report is most useful after the clock stops.`}
          </p>
        </div>
        <div className="report-hero-side">
          <div className="report-seal">
            <span className="mono-label">INSTRUMENT READOUT</span>
            <div className="report-seal-row">
              <span>Track</span>
              <strong>{playerApplicant ? 'Applicant' : 'Founder'}</strong>
            </div>
            <div className="report-seal-row">
              <span>Decision window</span>
              <strong>{run.outcome ? `${run.lastResolvedSprint} / ${TOTAL_SPRINTS} sprints` : `${run.sprint} / ${TOTAL_SPRINTS}`}</strong>
            </div>
            <div className="report-seal-row">
              <span>Verdict</span>
              <strong>{(outcome?.kind ?? 'PENDING').replaceAll('_', ' ')}</strong>
            </div>
            <div className="report-seal-row">
              <span>Replay</span>
              <strong>Deterministic</strong>
            </div>
          </div>
          <div className="report-actions">
            <button type="button" className="btn btn-primary" onClick={onNewRun}>
              New run <span className="btn-glyph">→</span>
            </button>
            <button type="button" className="btn btn-ghost" onClick={onBackToArena}>
              Back to arena
            </button>
            <button type="button" className="btn btn-ghost" onClick={onExportRun}>
              Export run
            </button>
            <button type="button" className="btn btn-ghost" onClick={onOpenData}>
              Edit dataset
            </button>
          </div>
        </div>
      </header>

      <section className="report-section">
        <div className="section-head">
          <Eyebrow>01 / Final state</Eyebrow>
          <span className="section-rule" />
          <span className="section-meta">Both tracks, as measured at the final tick</span>
        </div>

        <div className="report-final-grid">
          <div className={cx('panel final-card', playerApplicant && 'is-player')}>
            <div className="panel-head">
              <div>
                <Eyebrow>Applicant</Eyebrow>
                <h3>
                  {run.applicant.jobId && !run.applicant.fired && run.applicant.stage < 4
                    ? 'Employed at the end'
                    : 'Outside at the end'}
                </h3>
              </div>
              <Chip tone={run.applicant.fired ? 'bad' : run.applicant.stage <= 1 ? 'good' : 'warn'}>
                {applicantStage?.short ?? '—'}
              </Chip>
            </div>
            <div className="stat-grid stat-grid-loose">
              <Stat label="Stage" value={run.applicant.stage} sub={applicantStage?.name} />
              <Stat label="Suspicion" value={Math.round(run.applicant.suspicion)} sub="of 100" tone={run.applicant.suspicion >= 72 ? 'red' : 'amber'} />
              <Stat label="Employed sprints" value={run.applicant.employedSprints} sub={`${MIN_TENURE_SPRINTS} needed`} tone={run.applicant.employedSprints >= MIN_TENURE_SPRINTS ? 'lime' : 'amber'} />
              <Stat label="Hazards logged" value={Object.values(run.applicant.hazardCounts).reduce((sum, value) => sum + value, 0)} sub="organizational, not technical" tone="amber" />
            </div>
            <div className="final-track-note">
              <span className="mono-label">FILTER / POSTURE / FOCUS</span>
              <span>
                {run.applicant.rigor}% rigor · {run.applicant.posture.toLowerCase()} ·{' '}
                {run.applicant.probing.toLowerCase()} · {(run.applicant.stance ?? 'SHIP').toLowerCase().replaceAll('_', ' ')}
              </span>
            </div>
            {playerApplicant && <span className="player-flag">YOUR RUN</span>}
          </div>

          <div className={cx('panel final-card', !playerApplicant && 'is-player')}>
            <div className="panel-head">
              <div>
                <Eyebrow>Founder</Eyebrow>
                <h3>{run.founder.launched ? 'Live at the end' : 'Unlaunched at the end'}</h3>
              </div>
              <Chip tone={run.founder.users > FOUNDER_USER_GOAL && run.founder.mrr > FOUNDER_MRR_GOAL ? 'good' : 'warn'}>
                {founderStage?.short ?? '—'}
              </Chip>
            </div>
            <div className="stat-grid stat-grid-loose">
              <Stat label="Active users" value={formatNumber(run.founder.users)} sub={`${FOUNDER_USER_GOAL} needed`} tone={run.founder.users > FOUNDER_USER_GOAL ? 'lime' : 'amber'} />
              <Stat label="MRR" value={formatMoney(run.founder.mrr)} sub={`${formatMoney(FOUNDER_MRR_GOAL)} needed`} tone={run.founder.mrr > FOUNDER_MRR_GOAL ? 'lime' : 'amber'} />
              <Stat label="Quality" value={founderQuality(run.founder).toFixed(2)} sub={`activation ${effectiveOnboarding(run.founder).toFixed(2)}`} tone="cyan" />
              <Stat label="Peak users" value={formatNumber(run.founder.totalUsersEver)} sub={run.founder.launchSprint ? `launched S${run.founder.launchSprint}` : 'never launched'} />
            </div>
            <div className="final-track-note">
              <span className="mono-label">ALLOCATION</span>
              <span>
                {run.founder.alloc.core} core · {run.founder.alloc.onboarding} activation · {run.founder.alloc.discovery} discovery ·{' '}
                {run.founder.alloc.outreach} outreach
              </span>
            </div>
            {!playerApplicant && <span className="player-flag">YOUR RUN</span>}
          </div>
        </div>
      </section>

      <details className="report-fold">
        <summary>
          <span className="fold-summary-main">
            <span className="fold-eyebrow">02 / Timeline</span>
            <span className="fold-title">Both tracks over 26 sprints</span>
          </span>
          <span className="fold-chev" aria-hidden="true">+</span>
        </summary>
        <div className="report-fold-body">
          <div className="report-chart-toggle">
            <button
              type="button"
              className={cx('feed-filter', chartTrack === 'APPLICANT' && 'is-active')}
              onClick={() => setChartTrack('APPLICANT')}
            >
              Applicant
            </button>
            <button
              type="button"
              className={cx('feed-filter', chartTrack === 'FOUNDER' && 'is-active')}
              onClick={() => setChartTrack('FOUNDER')}
            >
              Founder
            </button>
          </div>
          <div className="panel chart-panel">
            <TimelineChart
              timeline={run.timeline}
              track={chartTrack}
              launchSprint={run.founder.launchSprint}
            />
          </div>
        </div>
      </details>

      <details
        className="report-fold"
        onToggle={(event) => setLabOpened(event.currentTarget.open)}
      >
        <summary>
          <span className="fold-summary-main">
            <span className="fold-eyebrow">03 / Sensitivity lab</span>
            <span className="fold-title">The shape of the friction</span>
          </span>
          <span className="fold-chev" aria-hidden="true">+</span>
        </summary>
        <div className="report-fold-body">
          <div className="sensitivity-intro">
            <p>
              A single run is an anecdote. This sweep replays both tracks across the decision surface: filter rigor ×
              workplace posture for the applicant, discovery allocation × product for the founder. Every cell uses the
              same seeds, so differences are policy, not luck. Applicant cells hold sprint focus at Ship, so the surface
              measures the search and conduct levers, not the post-hire stance.
            </p>
            <Callout tone={sensitivity?.recommendation.favored === 'FOUNDER' ? 'warn' : 'neutral'} title="How to read the matrix">
              Dark cells are hostile. Bright cells are survivable. The report is not advice; it is the shape of this
              dataset's friction. Change the data and the shape changes.
            </Callout>
          </div>

          {sensitivity ? (
            <div className="sensitivity-grid">
              <div className="panel sensitivity-panel">
                <div className="panel-head">
                  <div>
                    <Eyebrow>Applicant surface</Eyebrow>
                    <h3>Filter rigor × posture</h3>
                  </div>
                  <Chip tone="accent">BEST {formatPct(sensitivity.applicant.best.winRate)}</Chip>
                </div>
                <SensitivityHeatmap
                  track={sensitivity.applicant}
                  highlightRowKey={applicantCell?.rowKey}
                  highlightColKey={applicantCell?.colKey}
                />
                <div className="sensitivity-best">
                  <BestCell track={sensitivity.applicant} />
                </div>
                <p className="sensitivity-insight">{sensitivity.applicant.insight}</p>
              </div>

              <div className="panel sensitivity-panel">
                <div className="panel-head">
                  <div>
                    <Eyebrow>Founder surface</Eyebrow>
                    <h3>Discovery × product</h3>
                  </div>
                  <Chip tone="accent">BEST {formatPct(sensitivity.founder.best.winRate)}</Chip>
                </div>
                <SensitivityHeatmap
                  track={sensitivity.founder}
                  highlightRowKey={founderCell?.rowKey}
                  highlightColKey={founderCell?.colKey}
                />
                <div className="sensitivity-best">
                  <BestCell track={sensitivity.founder} />
                </div>
                <p className="sensitivity-insight">{sensitivity.founder.insight}</p>
              </div>
            </div>
          ) : (
            <div className="panel sensitivity-loading">
              <span className="loading-pulse" />
              Running 1,728 deterministic replays. The clock is cheap when nobody is in the room.
            </div>
          )}

          {sensitivity && (
            <div className={cx('recommendation', `favors-${sensitivity.recommendation.favored.toLowerCase()}`)}>
              <div className="recommendation-mark">
                {sensitivity.recommendation.favored === 'NEUTRAL' ? '≈' : sensitivity.recommendation.favored === 'APPLICANT' ? 'A' : 'F'}
              </div>
              <div>
                <Eyebrow>Dataset recommendation</Eyebrow>
                <h2>{sensitivity.recommendation.title}</h2>
                <p>{sensitivity.recommendation.body}</p>
              </div>
              <div className="recommendation-cells">
                <div>
                  <span className="mono-label">BEST APPLICANT</span>
                  <strong>{formatPct(sensitivity.applicant.best.winRate)}</strong>
                  <span>
                    {sensitivity.applicant.best.rowLabel} · {sensitivity.applicant.best.colLabel}
                  </span>
                </div>
                <div>
                  <span className="mono-label">BEST FOUNDER</span>
                  <strong>{formatPct(sensitivity.founder.best.winRate)}</strong>
                  <span>
                    {sensitivity.founder.best.rowLabel} · {sensitivity.founder.best.colLabel}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </details>

      <details className="report-fold">
        <summary>
          <span className="fold-summary-main">
            <span className="fold-eyebrow">04 / The record</span>
            <span className="fold-title">Every event this run produced</span>
          </span>
          <span className="fold-chev" aria-hidden="true">+</span>
        </summary>
        <div className="report-fold-body">
          <EventFeed events={run.events} />
        </div>
      </details>

      <footer className="report-footer">
        <span>
          {run.config.playerTrack === 'APPLICANT' ? 'Applicant' : 'Founder'} track · seed {seedLabel(run.config.seed)} ·{' '}
          {sensitivity ? `${formatNumber(sensitivity.runs)} sweep replays` : 'sweep pending'}
        </span>
        <button type="button" className="btn btn-ghost btn-small" onClick={onNewRun}>
          Run another seed <span className="btn-glyph">→</span>
        </button>
      </footer>
    </main>
  );
}

function BestCell({ track }: { track: SensitivityTrack }) {
  const cell: SensitivityCell = track.best;
  return (
    <>
      <span className="mono-label">BEST CONFIGURATION</span>
      <strong>
        {cell.rowLabel} × {cell.colLabel}
      </strong>
      <span>
        {formatPct(cell.winRate)} win rate · avg stage {cell.avgStage.toFixed(1)} · {formatNumber(cell.avgUsers)} users ·{' '}
        {formatMoney(cell.avgMrr)} MRR
      </span>
    </>
  );
}

function nearest(values: number[], target: number): number {
  return values.reduce((best, value) => (Math.abs(value - target) < Math.abs(best - target) ? value : best), values[0]);
}

function exportRun(dataset: Dataset, run: RunState) {
  downloadFile(
    `asymmetric-fit-run-${run.config.seed}.json`,
    JSON.stringify(
      {
        exported_at: new Date().toISOString(),
        run,
        dataset,
      },
      null,
      2,
    ),
  );
}

// Keep the helper available to the app shell without duplicating serialization.
export { exportRun };
