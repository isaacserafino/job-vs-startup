import { useMemo } from 'react';
import type { SensitivityTrack } from '../domain/sensitivity';
import { cx, formatPct } from '../lib/format';

function cellStyle(rate: number) {
  const hue = 8 + rate * 76;
  const lightness = 20 + rate * 26;
  const alpha = 0.45 + rate * 0.45;
  return {
    background: `hsl(${hue} 68% ${lightness}% / ${alpha})`,
    color: rate > 0.56 ? '#081006' : '#f2f4ea',
    borderColor: `hsl(${hue} 60% 45% / 0.4)`,
  };
}

export function SensitivityHeatmap({
  track,
  highlightRowKey,
  highlightColKey,
}: {
  track: SensitivityTrack;
  highlightRowKey?: string;
  highlightColKey?: string;
}) {
  const cellMap = useMemo(() => {
    const map = new Map<string, SensitivityTrack['cells'][number]>();
    for (const cell of track.cells) map.set(`${cell.rowKey}::${cell.colKey}`, cell);
    return map;
  }, [track]);

  return (
    <div className="heatmap-wrap">
      <div className="heatmap-scroll">
        <table className="heatmap">
          <thead>
            <tr>
              <th className="heatmap-corner" aria-label="Configuration" />
              {track.cols.map((col) => (
                <th key={col.key} scope="col">
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {track.rows.map((row) => (
              <tr key={row.key}>
                <th scope="row">{row.label}</th>
                {track.cols.map((col) => {
                  const cell = cellMap.get(`${row.key}::${col.key}`);
                  if (!cell) return <td key={col.key} />;
                  const isCurrent = row.key === highlightRowKey && col.key === highlightColKey;
                  return (
                    <td
                      key={col.key}
                      style={cellStyle(cell.winRate)}
                      className={cx('heatmap-cell', isCurrent && 'is-current')}
                      title={`${row.label} × ${col.label}\nWin rate ${formatPct(cell.winRate)} (${cell.samples} replays)\nAvg final stage ${cell.avgStage.toFixed(1)} · avg users ${Math.round(cell.avgUsers)} · avg MRR $${Math.round(cell.avgMrr)}`}
                    >
                      <span>{formatPct(cell.winRate)}</span>
                      {isCurrent && <span className="heatmap-current-mark">YOUR CELL</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="heatmap-legend">
        <span>0% survival</span>
        <span className="heatmap-gradient" />
        <span>100% survival</span>
      </div>
    </div>
  );
}
