import { useEffect, useMemo, useState } from 'react';
import type { Dataset } from '../domain/types';
import { DISCIPLINE_LABELS, HAZARD_LABELS } from '../domain/types';
import { jobsSchema, ideasSchema, workHistorySchema, validateJson, hasDuplicateIds, type FieldIssue } from '../domain/schema';
import { calibrateWorkHistory, channelFit, jobRisk, riskBand, clamp, HAZARD_ORDER } from '../domain/metrics';
import { DEFAULT_DATASET, SAMPLE_JSON } from '../domain/data.default';
import { cx, downloadFile, formatPct, formatNumber } from '../lib/format';
import { Callout, Chip, Eyebrow, SimpleBar } from '../components/ui';

type Tab = 'workHistory' | 'jobs' | 'ideas';

const TABS: Array<{ key: Tab; label: string; hint: string }> = [
  { key: 'workHistory', label: 'Work history', hint: 'Calibrates the five hazard weights.' },
  { key: 'jobs', label: 'Job descriptions', hint: 'The applicant decision surface.' },
  { key: 'ideas', label: 'Startup ideas', hint: 'The founder decision surface.' },
];

/**
 * Local-first data room. Everything is editable JSON, validated in the browser
 * with the same zod schema the simulation trusts. No upload, no account.
 */
export function DataScreen({
  dataset,
  onApply,
  onBack,
  runActive,
}: {
  dataset: Dataset;
  onApply: (dataset: Dataset) => void;
  onBack: () => void;
  runActive: boolean;
}) {
  const [tab, setTab] = useState<Tab>('workHistory');
  const [texts, setTexts] = useState(() => datasetTexts(dataset));
  const [issues, setIssues] = useState<FieldIssue[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setTexts(datasetTexts(dataset));
  }, [dataset]);

  const parsedHistory = useMemo(() => {
    const result = validateJson(texts.workHistory, workHistorySchema);
    return result.ok ? result.data : null;
  }, [texts.workHistory]);

  const parsedJobs = useMemo(() => {
    const result = validateJson(texts.jobs, jobsSchema);
    return result.ok ? result.data : null;
  }, [texts.jobs]);
  const parsedIdeas = useMemo(() => {
    const result = validateJson(texts.ideas, ideasSchema);
    return result.ok ? result.data : null;
  }, [texts.ideas]);

  const calibration = useMemo(
    () => calibrateWorkHistory(parsedHistory ?? dataset.workHistory),
    [parsedHistory, dataset.workHistory],
  );
  const maxWeight = Math.max(...HAZARD_ORDER.map((kind) => calibration.hazardWeights[kind]));

  const counts = {
    workHistory: parsedHistory?.length ?? null,
    jobs: parsedJobs?.length ?? null,
    ideas: parsedIdeas?.length ?? null,
  };

  function apply() {
    const all: FieldIssue[] = [];
    const work = validateJson(texts.workHistory, workHistorySchema);
    if (!work.ok) all.push(...work.issues.map((issue) => ({ ...issue, path: `workHistory.${issue.path}` })));
    const jobs = validateJson(texts.jobs, jobsSchema);
    if (!jobs.ok) all.push(...jobs.issues.map((issue) => ({ ...issue, path: `jobs.${issue.path}` })));
    const ideas = validateJson(texts.ideas, ideasSchema);
    if (!ideas.ok) all.push(...ideas.issues.map((issue) => ({ ...issue, path: `ideas.${issue.path}` })));

    if (all.length) {
      setIssues(all);
      setNotice(null);
      return;
    }

    const duplicateWork = hasDuplicateIds(work.ok ? work.data : []);
    const duplicateJobs = hasDuplicateIds(jobs.ok ? jobs.data : []);
    const duplicateIdeas = hasDuplicateIds(ideas.ok ? ideas.data : []);
    if (duplicateWork || duplicateJobs || duplicateIdeas) {
      setIssues([{ path: 'ids', message: `Duplicate id: ${duplicateWork ?? duplicateJobs ?? duplicateIdeas}` }]);
      return;
    }

    setIssues([]);
    setNotice('Dataset validated and applied. Calibration weights recomputed.');
    onApply({
      workHistory: work.ok ? work.data : DEFAULT_DATASET.workHistory,
      jobs: jobs.ok ? jobs.data : DEFAULT_DATASET.jobs,
      ideas: ideas.ok ? ideas.data : DEFAULT_DATASET.ideas,
    });
  }

  function loadDefaults() {
    setTexts(datasetTexts(DEFAULT_DATASET));
    setIssues([]);
    setNotice('Default corpus loaded into the editor. Apply to use it.');
  }

  function download() {
    downloadFile(
      'asymmetric-fit-dataset.json',
      JSON.stringify(
        {
          work_history: validateJson(texts.workHistory, workHistorySchema),
          job_descriptions: validateJson(texts.jobs, jobsSchema),
          startup_ideas: validateJson(texts.ideas, ideasSchema),
        },
        null,
        2,
      ),
    );
  }

  return (
    <main className="screen data-screen">
      <header className="data-hero">
        <div>
          <Eyebrow>Data room · local only</Eyebrow>
          <h1>
            The corpus
            <br />
            <em>is the argument.</em>
          </h1>
          <p>
            Change the work history and the hazard distribution moves. Change the job pool and the applicant's
            filter is worth something else. Change the ideas and passive discovery finds a different market. Nothing
            leaves this browser.
          </p>
        </div>
        <div className="data-hero-actions">
          <button type="button" className="btn btn-primary" onClick={apply}>
            Validate &amp; apply <span className="btn-glyph">→</span>
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setTexts(datasetTexts(dataset));
              setIssues([]);
              setNotice(null);
            }}
          >
            Revert edits
          </button>
          <button type="button" className="btn btn-ghost" onClick={loadDefaults}>
            Load defaults
          </button>
          <button type="button" className="btn btn-ghost" onClick={download}>
            Export dataset
          </button>
          <button type="button" className="btn btn-ghost" onClick={onBack}>
            Back
          </button>
        </div>
      </header>

      {runActive && (
        <div className="data-warning">
          A run is in storage. Applying a new dataset will clear it, because the replay would otherwise refer to a
          corpus that no longer exists.
        </div>
      )}

      <div className="data-tabs" role="tablist" aria-label="Dataset sections">
        {TABS.map((entry) => (
          <button
            key={entry.key}
            role="tab"
            aria-selected={tab === entry.key}
            className={cx('data-tab', tab === entry.key && 'is-active')}
            onClick={() => setTab(entry.key)}
          >
            <span>{entry.label}</span>
            <span className="data-tab-count">{counts[entry.key] ?? 'ERR'}</span>
            <span className="data-tab-hint">{entry.hint}</span>
          </button>
        ))}
      </div>

      <div className="data-layout">
        <section className="panel data-editor-panel">
          <div className="panel-head">
            <div>
              <Eyebrow>JSON editor</Eyebrow>
              <h3>{TABS.find((entry) => entry.key === tab)?.label}</h3>
            </div>
            <Chip tone={issues.length ? 'bad' : 'accent'}>{issues.length ? `${issues.length} ISSUE${issues.length === 1 ? '' : 'S'}` : 'SCHEMA-READY'}</Chip>
          </div>
          <textarea
            className="json-editor"
            spellCheck={false}
            value={texts[tab]}
            onChange={(event) => {
              setTexts((current) => ({ ...current, [tab]: event.target.value }));
              setIssues([]);
              setNotice(null);
            }}
            aria-label={`${tab} JSON`}
          />
          {issues.length > 0 && (
            <div className="issue-list">
              <strong>Validation blocked.</strong>
              <ul>
                {issues.slice(0, 12).map((issue, index) => (
                  <li key={`${issue.path}-${index}`}>
                    <span className="mono-label">{issue.path}</span> {issue.message}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {notice && <div className="data-notice">{notice}</div>}
        </section>

        <aside className="data-side">
          <div className="panel">
            <div className="panel-head">
              <div>
                <Eyebrow>Calibration preview</Eyebrow>
                <h3>Hazard weights</h3>
              </div>
              <Chip tone="neutral">{calibration.sampleSize} ROLES</Chip>
            </div>
            <p className="calibration-note">{calibration.note}</p>
            <div className="calibration-bars">
              {HAZARD_ORDER.map((kind) => (
                <div className="calibration-row" key={kind}>
                  <span className="calibration-label">{HAZARD_LABELS[kind]}</span>
                  <span className="calibration-track">
                    <span
                      className="calibration-fill"
                      style={{ width: `${clamp((calibration.hazardWeights[kind] / maxWeight) * 100, 4, 100)}%` }}
                    />
                  </span>
                  <span className="calibration-value">{formatPct(calibration.hazardShare[kind])}</span>
                </div>
              ))}
            </div>
            <div className="calibration-stats">
              <div>
                <span className="mono-label">TECH-FIRST</span>
                <strong>{formatPct(calibration.techFirstShare)}</strong>
              </div>
              <div>
                <span className="mono-label">DOMINANT</span>
                <strong>{calibration.dominantHazard ? HAZARD_LABELS[calibration.dominantHazard] : 'None'}</strong>
              </div>
            </div>
          </div>

          <div className="panel">
            <Eyebrow>Schema contract</Eyebrow>
            <p className="field-note">
              The editor requires the original field names. Optional extensions are accepted: company names,
              employment type, revenue per user, and blurbs.
            </p>
            <ul className="schema-list">
              <li><span className="mono-label">work_history</span> at least one role; hazard enums are strict.</li>
              <li><span className="mono-label">job_descriptions</span> ratio fields must be 0–1; company size a positive integer.</li>
              <li><span className="mono-label">startup_ideas</span> channel must be one of four known distribution surfaces.</li>
            </ul>
            <button
              type="button"
              className="text-button"
              onClick={() =>
                downloadFile('asymmetric-fit-sample.json', JSON.stringify(SAMPLE_JSON, null, 2))
              }
            >
              Download a known-good sample →
            </button>
          </div>

          <Callout tone="neutral" title="Why data, not cards">
            No unlocks, no upgrades, no lucky draws. The only randomised surface is the seeded run. Strategic variety
            comes from changing the corpus and your policy, not from collecting a better hand.
          </Callout>
        </aside>
      </div>

      <DataPreview tab={tab} dataset={dataset} texts={texts} />
    </main>
  );
}

function DataPreview({
  tab,
  dataset,
  texts,
}: {
  tab: Tab;
  dataset: Dataset;
  texts: Record<Tab, string>;
}) {
  const history = validateJson(texts.workHistory, workHistorySchema);
  const jobs = validateJson(texts.jobs, jobsSchema);
  const ideas = validateJson(texts.ideas, ideasSchema);
  const active = tab === 'workHistory' ? history : tab === 'jobs' ? jobs : ideas;

  return (
    <section className="data-preview">
      <div className="section-head">
        <Eyebrow>Preview / {TABS.find((entry) => entry.key === tab)?.label}</Eyebrow>
        <span className="section-rule" />
        <span className="section-meta">{active.ok ? `${active.data.length} records valid` : 'Fix validation before previewing'}</span>
      </div>

      {!active.ok && (
        <div className="panel empty-preview">
          The current {tab} tab does not validate. The engine will not accept it.
        </div>
      )}

      {active.ok && tab === 'workHistory' && (
        <div className="data-table-wrap panel">
          <table className="data-table">
            <thead>
              <tr>
                <th>Role</th>
                <th>Company</th>
                <th>Scale</th>
                <th>Triggers</th>
                <th>Exit</th>
              </tr>
            </thead>
            <tbody>
              {(history.ok ? history.data : dataset.workHistory).map((entry) => (
                <tr key={entry.role_id}>
                  <td>{entry.stated_role}</td>
                  <td>{entry.company_name ?? '—'}</td>
                  <td><Chip tone="neutral">{entry.company_scale.replaceAll('_', ' ')}</Chip></td>
                  <td className="cell-mono">{entry.triggers_encountered.map((kind) => HAZARD_LABELS[kind]).join(' · ') || 'None'}</td>
                  <td className="cell-mono">{entry.exit_outcome.replaceAll('_', ' ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {active.ok && tab === 'jobs' && (
        <div className="data-table-wrap panel">
          <table className="data-table">
            <thead>
              <tr>
                <th>Role</th>
                <th>Company</th>
                <th>Size</th>
                <th>Risk</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(jobs.ok ? jobs.data : dataset.jobs).map((job) => {
                const risk = jobRisk(job);
                return (
                  <tr key={job.jd_id}>
                    <td>{job.title}</td>
                    <td>{job.company_name ?? '—'}</td>
                    <td className="cell-mono">{formatNumber(job.company_size)}</td>
                    <td>
                      <div className="inline-risk">
                        <Chip tone={risk > 0.65 ? 'bad' : risk > 0.42 ? 'warn' : 'good'}>{riskBand(risk)}</Chip>
                        <SimpleBar label="" value={risk * 100} max={100} suffix="%" tone={risk > 0.65 ? 'red' : risk > 0.42 ? 'amber' : 'lime'} />
                      </div>
                    </td>
                    <td className="cell-mono">{job.lead_bait_switch_flag ? 'LEAD BAIT' : ''}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {active.ok && tab === 'ideas' && (
        <div className="data-table-wrap panel">
          <table className="data-table">
            <thead>
              <tr>
                <th>Concept</th>
                <th>Channel</th>
                <th>Clarity</th>
                <th>Onboarding</th>
                <th>Persuasion</th>
                <th>Fit</th>
              </tr>
            </thead>
            <tbody>
              {(ideas.ok ? ideas.data : dataset.ideas).map((idea) => (
                <tr key={idea.idea_id}>
                  <td>{idea.concept_name}</td>
                  <td className="cell-mono">{DISCIPLINE_LABELS[idea.primary_discovery_channel]}</td>
                  <td className="cell-mono">{formatPct(idea.target_problem_clarity)}</td>
                  <td className="cell-mono">{formatPct(idea.self_serve_onboarding_fit)}</td>
                  <td className="cell-mono">{formatPct(idea.persuasion_dependency_score)}</td>
                  <td className="cell-mono">{formatPct(channelFit(idea))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function datasetTexts(dataset: Dataset): Record<Tab, string> {
  return {
    workHistory: JSON.stringify(dataset.workHistory, null, 2),
    jobs: JSON.stringify(dataset.jobs, null, 2),
    ideas: JSON.stringify(dataset.ideas, null, 2),
  };
}
