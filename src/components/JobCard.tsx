import type { JobDescription } from '../domain/types';
import { companySizeLabel, jobCleanliness, jobRisk, riskBand } from '../domain/metrics';
import { formatNumber, formatPct, cx } from '../lib/format';
import { Chip, SimpleBar } from './ui';

const RISK_TONE = {
  LOW: 'good',
  GUARDED: 'neutral',
  ELEVATED: 'warn',
  HOSTILE: 'bad',
} as const;

export function JobCard({
  job,
  onAccept,
  mode = 'offer',
}: {
  job: JobDescription;
  onAccept?: (id: string) => void;
  mode?: 'offer' | 'dossier';
}) {
  const risk = jobRisk(job);
  const band = riskBand(risk);
  const fit = jobCleanliness(job);
  return (
    <article className={cx('job-card', mode === 'dossier' && 'is-dossier')}>
      <div className="job-card-top">
        <div>
          <div className="job-company">
            {job.company_name ?? 'Undisclosed company'} · {companySizeLabel(job.company_size)}
            {job.is_remote ? ' · Remote' : ' · On-site'}
            {job.employment_type === 'CONTRACTOR' ? ' · Contract' : ''}
          </div>
          <h3>{job.title}</h3>
        </div>
        <div className="job-risk">
          <Chip tone={RISK_TONE[band]}>{band}</Chip>
          <span className="mono-label">RISK {formatPct(risk)}</span>
        </div>
      </div>

      {mode === 'offer' && job.raw_text_snippet && <p className="job-snippet">“{job.raw_text_snippet}”</p>}

      <div className="job-metrics">
        <SimpleBar label="Engineering autonomy" value={job.tech_vs_bureaucracy_ratio * 100} max={100} suffix="%" tone="cyan" />
        <SimpleBar label="Soft-skill keyword density" value={job.soft_skill_keyword_density * 100} max={100} suffix="%" tone="amber" />
        <SimpleBar label="Fake-peer risk" value={job.fake_peer_risk_score * 100} max={100} suffix="%" tone="red" />
      </div>

      <div className="job-flags">
        <Chip tone="accent">FIT {formatPct(fit)}</Chip>
        {job.lead_bait_switch_flag && <Chip tone="bad">LEAD BAIT FLAG</Chip>}
        {job.soft_skill_keyword_density > 0.8 && <Chip tone="warn">SOFT-SKILL WALL</Chip>}
        {job.fake_peer_risk_score > 0.5 && <Chip tone="warn">SHADOW AUTHORITY</Chip>}
        <span className="job-size">~{formatNumber(job.company_size)} employees</span>
      </div>

      {mode === 'offer' && onAccept && (
        <button type="button" className="btn btn-primary job-accept" onClick={() => onAccept(job.jd_id)}>
          Accept offer <span className="btn-glyph">→</span>
        </button>
      )}
    </article>
  );
}
