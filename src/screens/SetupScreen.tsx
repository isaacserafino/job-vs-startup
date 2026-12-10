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

  return (
    <main className="screen setup-screen">
      {existingRun && (
        <div className="resume-banner">
          <div>
            <strong>Run in storage.</strong> Sprint {existingRun.sprint} of 26 ·{' '}
            {existingRun.config.playerTrack === 'APPLICANT' ? 'Applicant' : 'Founder'} track · seed{' '}
            {seedLabel(existingRun.config.seed)}
            {existingRun.outcome ? ' · concluded' : ''}.
          </div>
          <div className="resume-actions">
            <button type="button" className="btn btn-ghost btn-small" onClick={onResume}>
              Resume <span className="btn-glyph">→</span>
            </button>
            <button type="button" className="btn btn-ghost btn-small" onClick={onDiscard}>
              Discard
            </button>
          </div>
        </div>
      )}

      <section className="setup-hero">
        <div className="hero-copy">
          <Eyebrow>Structural compatibility instrument · v1.0</Eyebrow>
          <h1>
            Two ways
            <br />
            to fail.
            <br />
            <em>Pick one.</em>
          </h1>
          <p className="hero-lede">
            A 26-sprint, data-driven instrument for a single binary decision: take the job, or build the thing.
            No budgets, no cards, no charisma upgrades. Just two organizational environments and a fixed social
            interface set to zero.
          </p>
          <div className="premise-line">
            <span className="premise-tag">PREMISE</span>
            <span>
              AI made routine execution cheap. Organizations responded by raising the price of reading the room.
            </span>
          </div>
          <div className="hero-caveat">
            Satire is the delivery mechanism. The hazard distribution is the point. Every number below is
            deterministic, seedable, and replayable.
          </div>
        </div>

        <aside className="hero-side">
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
          <div className="hero-aside-note">
            <span className="mono-label">ASYMMETRY</span>
            <p>
              The opposite track runs in parallel as an autonomous counterfactual. You cannot control it. You can only
              outlive it.
            </p>
          </div>
        </aside>
      </section>

      <section className="setup-section">
        <div className="section-head">
          <Eyebrow>01 / Select track</Eyebrow>
          <span className="section-rule" />
          <span className="section-meta">26 sprints · 1 year · one social interface</span>
        </div>
        <div className="track-grid">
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
            <TrackGlyph track="APPLICANT" />
            <span className="track-divider" />
            <span className="track-facts">
              <span>
                <span className="fact-label">VICTORY</span>
                <span className="fact-value">Reach sprint 26 at Stage 0 or 1, with 20+ employed sprints.</span>
              </span>
              <span>
                <span className="fact-label">PRIMARY HAZARD</span>
                <span className="fact-value">Non-literal communication, shadow authority, status defense.</span>
              </span>
              <span>
                <span className="fact-label">LEVERS</span>
                <span className="fact-value">JD filter rigor · probing posture · workplace posture.</span>
              </span>
            </span>
            <span className="track-ladder">
              <StageLadder stages={APPLICANT_STAGES} current={-1} compact />
            </span>
            <span className="track-select">{track === 'APPLICANT' ? 'Selected' : 'Select track'} <span>→</span></span>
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
            <TrackGlyph track="FOUNDER" />
            <span className="track-divider" />
            <span className="track-facts">
              <span>
                <span className="fact-label">VICTORY</span>
                <span className="fact-value">&gt;100 active users and &gt;$1,000 MRR before sprint 26.</span>
              </span>
              <span>
                <span className="fact-label">PRIMARY HAZARD</span>
                <span className="fact-value">Market apathy, false validation, hostile strangers, partner theatre.</span>
              </span>
              <span>
                <span className="fact-label">LEVERS</span>
                <span className="fact-value">Core · onboarding · passive discovery · outreach.</span>
              </span>
            </span>
            <span className="track-ladder">
              <StageLadder stages={FOUNDER_STAGES} current={-1} compact />
            </span>
            <span className="track-select">{track === 'FOUNDER' ? 'Selected' : 'Select track'} <span>→</span></span>
          </button>
        </div>
      </section>

      <section className="setup-section">
        <div className="section-head">
          <Eyebrow>02 / Run parameters</Eyebrow>
          <span className="section-rule" />
          <span className="section-meta">All options visible · no decks · no gacha</span>
        </div>
        <div className="config-grid">
          <div className="config-panel">
            <div className="seed-block">
              <label htmlFor="seed-input">Deterministic seed</label>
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
                <button
                  type="button"
                  className="btn btn-icon"
                  onClick={() => {
                    const next = Math.floor(100000 + Math.random() * 899999);
                    setSeedText(String(next));
                    onSeedChange(next);
                  }}
                  title="Randomize seed"
                >
                  <Icon name="dice" />
                </button>
              </div>
              <p className="field-note">Same seed, same decisions, same run. Change the seed to reroll the market.</p>
            </div>

            <div className="dataset-summary">
              <div className="dataset-head">
                <span className="panel-label">Loaded dataset</span>
                <button type="button" className="text-button" onClick={onOpenData}>
                  Edit data →
                </button>
              </div>
              <div className="dataset-counts">
                <span><strong>{dataset.workHistory.length}</strong> work-history records</span>
                <span><strong>{dataset.jobs.length}</strong> job descriptions</span>
                <span><strong>{dataset.ideas.length}</strong> startup ideas</span>
              </div>
              <p className="field-note">
                Calibration weights the five organizational hazards from your recorded history. The job and idea pools
                are the real decision surfaces.
              </p>
            </div>

            <div className="start-block">
              <div className="start-note">
                <span className="mono-label">TIME BOX</span>
                <span>26 sprints. No extensions. No sabbatical.</span>
              </div>
              <ButtonMimic
                onClick={onStart}
                label={`Begin run as ${track === 'APPLICANT' ? 'applicant' : 'founder'}`}
                hint="Initializes the 26-sprint clock."
              />
            </div>
          </div>

          <div className="calibration-panel">
            <div className="panel-label">Hazard calibration from work history</div>
            <p className="calibration-note">{calibration.note}</p>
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
        </div>
      </section>

      <footer className="setup-footer">
        <span>
          {formatNumber(dataset.jobs.length * dataset.ideas.length)} structural combinations · deterministic replay ·
          no backend
        </span>
        <span className="mono-label">LOCAL / PRIVATE / CLINICAL</span>
      </footer>
    </main>
  );
}
