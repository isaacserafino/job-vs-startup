import { useId } from 'react';
import type { TimelinePoint, Track } from '../domain/types';
import { cx } from '../lib/format';

const W = 720;
const H = 250;
const PAD = { left: 44, right: 18, top: 20, bottom: 34 };
const PLOT_W = W - PAD.left - PAD.right;
const PLOT_H = H - PAD.top - PAD.bottom;
const MAX_SPRINT = 26;

function xFor(sprint: number): number {
  return PAD.left + (sprint / MAX_SPRINT) * PLOT_W;
}

function yFor(value: number, max: number): number {
  return PAD.top + PLOT_H - (value / max) * PLOT_H;
}

function line(points: Array<{ x: number; y: number }>): string {
  return points.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' ');
}

export function TimelineChart({
  timeline,
  track,
  launchSprint,
  className,
}: {
  timeline: TimelinePoint[];
  track: Track;
  launchSprint?: number | null;
  className?: string;
}) {
  const gradientId = useId().replaceAll(':', '');
  const last = timeline[timeline.length - 1];
  const ticks = [0, 4, 8, 12, 16, 20, 26];

  if (track === 'APPLICANT') {
    const points = timeline.map((point) => ({
      x: xFor(point.sprint),
      y: yFor(Math.min(100, point.applicant.suspicion), 100),
    }));
    const markers = timeline.filter((point, index) => {
      if (index === 0) return false;
      return point.applicant.stage !== timeline[index - 1].applicant.stage;
    });

    return (
      <div className={cx('timeline-chart', className)}>
        <div className="chart-legend">
          <span className="legend-item"><span className="legend-swatch swatch-amber" /> Manager suspicion</span>
          <span className="legend-item"><span className="legend-swatch swatch-cyan" /> Employed</span>
          <span className="legend-item"><span className="legend-swatch swatch-line" /> Stage thresholds</span>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Applicant suspicion and employment timeline">
          <defs>
            <linearGradient id={`susp-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffb95e" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#ffb95e" stopOpacity="0" />
            </linearGradient>
          </defs>
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={xFor(tick)} x2={xFor(tick)} y1={PAD.top} y2={PAD.top + PLOT_H} className="chart-grid" />
              <text x={xFor(tick)} y={H - 12} className="chart-axis" textAnchor="middle">
                {tick === 0 ? 'START' : `S${tick}`}
              </text>
            </g>
          ))}
          {[0, 25, 50, 75, 100].map((value) => (
            <g key={value}>
              <line x1={PAD.left} x2={PAD.left + PLOT_W} y1={yFor(value, 100)} y2={yFor(value, 100)} className="chart-grid" />
              <text x={PAD.left - 8} y={yFor(value, 100) + 3} className="chart-axis" textAnchor="end">
                {value}
              </text>
            </g>
          ))}
          {timeline.map((point) => {
            if (!point.applicant.employed || point.sprint === 0) return null;
            return (
              <rect
                key={`emp-${point.sprint}`}
                x={xFor(point.sprint) - 4}
                y={PAD.top}
                width={8}
                height={PLOT_H}
                className="chart-employment"
              />
            );
          })}
          {[22, 46, 72].map((threshold, index) => (
            <g key={threshold}>
              <line
                x1={PAD.left}
                x2={PAD.left + PLOT_W}
                y1={yFor(threshold, 100)}
                y2={yFor(threshold, 100)}
                className="chart-threshold"
              />
              <text x={PAD.left + 6} y={yFor(threshold, 100) - 4} className="chart-threshold-label">
                STAGE {index + 1}
              </text>
            </g>
          ))}
          <path d={`${line(points)} L${points[points.length - 1]?.x ?? PAD.left},${PAD.top + PLOT_H} L${PAD.left},${PAD.top + PLOT_H} Z`} fill={`url(#susp-${gradientId})`} />
          <path d={line(points)} className="chart-line chart-line-amber" />
          {markers.map((point) => (
            <g key={`marker-${point.sprint}`}>
              <circle
                cx={xFor(point.sprint)}
                cy={yFor(Math.min(100, point.applicant.suspicion), 100)}
                r={4.5}
                className={cx('chart-marker', point.applicant.stage >= 3 ? 'is-bad' : point.applicant.stage >= 2 ? 'is-warn' : 'is-good')}
              />
              <text
                x={xFor(point.sprint)}
                y={yFor(Math.min(100, point.applicant.suspicion), 100) - 10}
                className="chart-marker-label"
                textAnchor="middle"
              >
                S{point.applicant.stage}
              </text>
            </g>
          ))}
          {last && (
            <text
              x={xFor(last.sprint) - 4}
              y={Math.max(PAD.top + 10, yFor(Math.min(100, last.applicant.suspicion), 100) - 12)}
              className="chart-last-value"
              textAnchor="end"
            >
              {Math.round(last.applicant.suspicion)}
            </text>
          )}
        </svg>
      </div>
    );
  }

  const userPct = timeline.map((point) => Math.min(160, (point.founder.users / 100) * 100));
  const mrrPct = timeline.map((point) => Math.min(160, (point.founder.mrr / 1000) * 100));
  const maxY = 160;
  const userPoints = timeline.map((point, index) => ({ x: xFor(point.sprint), y: yFor(userPct[index], maxY) }));
  const mrrPoints = timeline.map((point, index) => ({ x: xFor(point.sprint), y: yFor(mrrPct[index], maxY) }));

  return (
    <div className={cx('timeline-chart', className)}>
      <div className="chart-legend">
        <span className="legend-item"><span className="legend-swatch swatch-lime" /> Active users vs 100 goal</span>
        <span className="legend-item"><span className="legend-swatch swatch-cyan dashed" /> MRR vs $1k goal</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Founder users and MRR timeline">
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={xFor(tick)} x2={xFor(tick)} y1={PAD.top} y2={PAD.top + PLOT_H} className="chart-grid" />
            <text x={xFor(tick)} y={H - 12} className="chart-axis" textAnchor="middle">
              {tick === 0 ? 'START' : `S${tick}`}
            </text>
          </g>
        ))}
        {[0, 50, 100, 150].map((value) => (
          <g key={value}>
            <line x1={PAD.left} x2={PAD.left + PLOT_W} y1={yFor(value, maxY)} y2={yFor(value, maxY)} className="chart-grid" />
            <text x={PAD.left - 8} y={yFor(value, maxY) + 3} className="chart-axis" textAnchor="end">
              {value}%
            </text>
          </g>
        ))}
        <line x1={PAD.left} x2={PAD.left + PLOT_W} y1={yFor(100, maxY)} y2={yFor(100, maxY)} className="chart-goal" />
        <text x={PAD.left + PLOT_W - 4} y={yFor(100, maxY) - 5} className="chart-goal-label" textAnchor="end">
          VICTORY THRESHOLD
        </text>
        {launchSprint ? (
          <g>
            <line x1={xFor(launchSprint)} x2={xFor(launchSprint)} y1={PAD.top} y2={PAD.top + PLOT_H} className="chart-launch" />
            <text x={xFor(launchSprint) + 5} y={PAD.top + 10} className="chart-launch-label">
              LAUNCH
            </text>
          </g>
        ) : null}
        <path d={line(mrrPoints)} className="chart-line chart-line-cyan chart-line-dashed" />
        <path d={line(userPoints)} className="chart-line chart-line-lime" />
        {last && (
          <g>
            <circle cx={xFor(last.sprint)} cy={yFor(userPct[userPct.length - 1], maxY)} r={4} className="chart-marker is-good" />
            <text
              x={xFor(last.sprint) - 4}
              y={Math.max(PAD.top + 10, yFor(userPct[userPct.length - 1], maxY) - 12)}
              className="chart-last-value"
              textAnchor="end"
            >
              {Math.round(last.founder.users)} users
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}
