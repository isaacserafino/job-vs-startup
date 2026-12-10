import { useMemo, useState } from 'react';
import type { Dataset, RunState, Track } from '../domain/types';
import { HAZARD_LABELS, APPLICANT_STAGES, FOUNDER_STAGES } from '../domain/types';
import { calibrateWorkHistory, clamp, HAZARD_ORDER } from '../domain/metrics';
import { formatNumber, formatPct, seedLabel, cx } from '../lib/format';
import { ButtonMimic } from '../components/ButtonMimic';
import { HeroSchematic, TrackGlyph } from '../components/Illustrations';
import { Callout, Chip, Eyebrow, Icon, LockedTag, StageLadder } from '../components/ui';

export function SetupScreen({
  dataset,
  seed,
  track,
  existingRun,
  onSeedChange,
  onTrackChange,
  onStart,
  onOpenData,
  onResume,
  onDiscard,
}: {
  dataset: Dataset;
  seed: number;
  track: Track;
  existingRun: RunState | null;
  onSeedChange: (seed: number) => void;
  onTrackChange: (track: Track) => void;
  onStart: () => void;
  onOpenData: () => void;
  onResume: () => void;
  onDiscard: () => void;
}) {
  const calibration = useMemo(() => calibrateWorkHistory(dataset.workHistory), [dataset.workHistory]);
  const maxWeight = Math.max(...HAZARD_ORDER.map((kind) => calibration.hazardWeights[kind]));
  const [seedText, setSeedText] = useState(String(seed));

  function commitSeed() {
    const numeric = Number(seedText.replace(/[^\d]/g, ''));
    if (Number.isFinite(numeric) && numeric > 0) onSeedChange(numeric);
    else setSeedText(String(seed));
  }

  function randomizeSeed() {
    const next = Math.floor(100000 + Math.random() * 899999);
    setSeedText(String(next));
    onSeedChange(next);
  }

  return (
    <main className="screen setup-screen">
      {existingRun && (
        <div className="resume-banner">
          <div>
            <strong>Run in storage.</strong> Sprint {existingRun.sprint} of 26 ·{' '}
            {existingRun.config.playerTrack === 'APPLICANT' ? 'Applicant' : 'Founder'} · seed{' '}
            {seedLabel(existingRun.config.seed)}
            {existingRun.outcome ? ' · concluded' : ''}.
          </div>
          <div className="resume-actions">
            <button type="button" className="btn btn-primary btn-small" onClick={onResume}>
              Resume <span className="btn-glyph">→</span>
            </button>
            <button type="button" className="btn btn-ghost btn-small" onClick={onDiscard}>
              Discard
            </button>
          </div>
        </div>
      )}

      <section className="setup-hero">
        <Eyebrow>26 sprints · one social interface</Eyebrow>
        <h1>
          Two ways
          <br />
          to fail.
          <br />
          <em>Pick one.</em>
        </h1>
        <p className="hero-lede">
          Take the job, or build the thing. Same clock, same fixed profile, zero soft skills to level up.
        </p>
        <div className="premise-line">
          <span className="premise-tag">PREMISE</span>
          <span>Execution is cheap now. Reading the room is the whole game.</span>
        </div>
      </section>

      <section className="setup-section">
        <div className="section-head">
          <Eyebrow>01 / Select track</Eyebrow>
          <span className="section-meta">Two exits</span>
        </div>
        <div className="track-grid" role="group" aria-label="Select a track">
          <button
            type="button"
            className={cx('track-card', track === 'APPLICANT' && 'is-selected')}
            onClick={() => onTrackChange('APPLICANT')}
            aria-pressed={track === 'APPLICANT'}
          >
            <span className="track-head">
              <span className="track-code">TRACK A</span>
              <Chip tone={track === 'APPLICANT' ? 'accent' : 'neutral'}>Applicant</Chip>
            </span>
            <span className="track-title">The Applicant</span>
            <span className="track-punch">You will get hired. That is not the hard part.</span>
            <span className="track-facts">
              <span>
                <span className="fact-label">WIN</span>
                <span className="fact-value">Reach sprint 26 at Stage 0 or 1, with 20+ employed sprints.</span>
              </span>
            </span>
            {track === 'APPLICANT' && (
              <>
                <TrackGlyph track="APPLICANT" />
                <span className="track-ladder">
                  <StageLadder stages={APPLICANT_STAGES} current={-1} compact />
                </span>
              </>
            )}
            <span className="track-select">
              {track === 'APPLICANT' ? 'Selected' : 'Select track'} <span>→</span>
            </span>
          </button>

          <button
            type="button"
            className={cx('track-card', track === 'FOUNDER' && 'is-selected')}
            onClick={() => onTrackChange('FOUNDER')}
            aria-pressed={track === 'FOUNDER'}
          >
            <span className="track-head">
              <span className="track-code">TRACK B</span>
              <Chip tone={track === 'FOUNDER' ? 'accent' : 'neutral'}>Founder</Chip>
            </span>
            <span className="track-title">The Founder</span>
            <span className="track-punch">You will ship the product. That is not the hard part.</span>
            <span className="track-facts">
              <span>
                <span className="fact-label">WIN</span>
                <span className="fact-value">&gt;100 active users and &gt;$1,000 MRR before sprint 26.</span>
              </span>
            </span>
            {track === 'FOUNDER' && (
              <>
                <TrackGlyph track="FOUNDER" />
                <span className="track-ladder">
                  <StageLadder stages={FOUNDER_STAGES} current={-1} compact />
                </span>
              </>
            )}
            <span className="track-select">
              {track === 'FOUNDER' ? 'Selected' : 'Select track'} <span>→</span>
            </span>
          </button>
        </div>
      </section>

      <section className="setup-section setup-launch">
        <div className="section-head">
          <Eyebrow>02 / Seed &amp; launch</Eyebrow>
          <span className="section-meta">Deterministic</span>
        </div>
        <p className="field-note">
          Same seed, same decisions, same run. Reroll the market only if you want a different hand.
        </p>
      </section>

      <div className="setup-dock">
        <div className="setup-dock-seed">
          <label htmlFor="seed-input">Seed</label>
          <div className="seed-control">
            <input
              id="seed-input"
              value={seedText}
              inputMode="numeric"
              onChange={(event) => setSeedText(event.target.value)}
              onBlur={commitSeed}
              onKeyDown={(event) => {
                if (event.key === 'Enter') commitSeed();
              }}
            />
            <button type="button" className="btn btn-icon" onClick={randomizeSeed} title="Randomize seed" aria-label="Randomize seed">
              <Icon name="dice" />
            </button>
          </div>
        </div>
        <ButtonMimic
          onClick={onStart}
          label={`Begin as ${track === 'APPLICANT' ? 'applicant' : 'founder'}`}
          hint="Starts the 26-sprint clock."
        />
      </div>

      <details className="fold">
        <summary>
          <span>
            <span className="fold-eyebrow">01 / Briefing</span>
            <span className="fold-title">The instrument</span>
          </span>
          <span className="fold-hint">Profile, schematic, caveat</span>
        </summary>
        <div className="fold-body">
          <HeroSchematic />
          <div className="profile-card">
            <div className="panel-label">Fixed player profile</div>
            <div className="profile-row">
              <span>Technical execution</span>
              <strong>MAX</strong>
            </div>
            <div className="profile-row">
              <span>Interviews &amp; ATS</span>
              <strong>SOLVED</strong>
            </div>
            <div className="profile-row">
              <span>Post-traction scaling</span>
              <strong>SOLVED</strong>
            </div>
            <div className="profile-row is-zero">
              <span>Soft skills / room reading</span>
              <strong>0.00</strong>
            </div>
            <div className="profile-lock">
              <LockedTag>Immutable for the duration</LockedTag>
            </div>
            <p className="profile-note">
              The player is a 20-year architect. The technical interview is a formality. Everything after it is the
              simulation.
            </p>
          </div>
          <p className="fold-copy">
            AI made routine execution cheap. Organizations responded by raising the price of reading the room.
            Satire is the delivery mechanism; the hazard distribution is the point.
          </p>
          <div className="hero-aside-note">
            <span className="mono-label">ASYMMETRY</span>
            <p>
              The opposite track runs in parallel as an autonomous counterfactual. You cannot control it. You can only
              outlive it.
            </p>
          </div>
        </div>
      </details>

      <details className="fold">
        <summary>
          <span>
            <span className="fold-eyebrow">02 / Calibration</span>
            <span className="fold-title">Hazard weights</span>
          </span>
          <span className="fold-hint">From {calibration.sampleSize} roles</span>
        </summary>
        <div className="fold-body">
          <p className="fold-copy">{calibration.note}</p>
          <div className="calibration-bars">
            {HAZARD_ORDER.map((kind) => {
              const share = calibration.hazardShare[kind];
              const weight = calibration.hazardWeights[kind];
              return (
                <div className="calibration-row" key={kind}>
                  <span className="calibration-label">{HAZARD_LABELS[kind]}</span>
                  <span className="calibration-track">
                    <span
                      className="calibration-fill"
                      style={{ width: `${clamp((weight / maxWeight) * 100, 4, 100)}%` }}
                    />
                  </span>
                  <span className="calibration-value">{formatPct(share)}</span>
                </div>
              );
            })}
          </div>
          <div className="calibration-stats">
            <div>
              <span className="mono-label">HISTORY</span>
              <strong>{calibration.sampleSize} roles</strong>
            </div>
            <div>
              <span className="mono-label">TECH-FIRST</span>
              <strong>{formatPct(calibration.techFirstShare)}</strong>
            </div>
            <div>
              <span className="mono-label">DOMINANT</span>
              <strong>{calibration.dominantHazard ? HAZARD_LABELS[calibration.dominantHazard] : 'None'}</strong>
            </div>
          </div>
          <Callout tone="neutral" title="Structural, not personal">
            The simulation treats dysfunction as weather. It does not ask you to be more likable. It asks which
            environment your interface survives.
          </Callout>
        </div>
      </details>

      <details className="fold">
        <summary>
          <span>
            <span className="fold-eyebrow">03 / Corpus</span>
            <span className="fold-title">Loaded dataset</span>
          </span>
          <span className="fold-hint">{formatNumber(dataset.jobs.length * dataset.ideas.length)} combinations</span>
        </summary>
        <div className="fold-body">
          <div className="dataset-counts">
            <span><strong>{dataset.workHistory.length}</strong> work-history records</span>
            <span><strong>{dataset.jobs.length}</strong> job descriptions</span>
            <span><strong>{dataset.ideas.length}</strong> startup ideas</span>
          </div>
          <p className="field-note">
            Calibration weights the five organizational hazards from your recorded history. The job and idea pools
            are the real decision surfaces.
          </p>
          <button type="button" className="btn btn-ghost" onClick={onOpenData}>
            Open data room <span className="btn-glyph">→</span>
          </button>
        </div>
      </details>

      <footer className="setup-footer">
        <span>Deterministic replay · no backend · no telemetry</span>
        <span className="mono-label">LOCAL / PRIVATE / CLINICAL</span>
      </footer>
    </main>
  );
}
