import type { CSSProperties, ReactNode } from 'react';
import { cx } from '../lib/format';

export function Chip({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode;
  tone?: 'neutral' | 'good' | 'warn' | 'bad' | 'accent';
  className?: string;
}) {
  return <span className={cx('chip', `chip-${tone}`, className)}>{children}</span>;
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('eyebrow', className)}>{children}</div>;
}

export function Slider({
  label,
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  suffix = '%',
  hint,
  disabled = false,
  accent = 'lime',
  minLabel,
  maxLabel,
  testId,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  hint?: ReactNode;
  disabled?: boolean;
  accent?: 'lime' | 'amber' | 'red' | 'cyan';
  minLabel?: string;
  maxLabel?: string;
  testId?: string;
}) {
  const progress = ((value - min) / Math.max(1, max - min)) * 100;
  const style = { '--slider-progress': `${progress}%` } as CSSProperties;
  return (
    <div className={cx('slider', disabled && 'is-disabled', `accent-${accent}`)}>
      <div className="slider-head">
        <label htmlFor={testId ?? label}>{label}</label>
        <span className="slider-value">
          {value}
          {suffix}
        </span>
      </div>
      <input
        id={testId ?? label}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        style={style}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      {(minLabel || maxLabel) && (
        <div className="slider-scale">
          <span>{minLabel}</span>
          <span>{maxLabel}</span>
        </div>
      )}
      {hint && <p className="slider-hint">{hint}</p>}
    </div>
  );
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  columns = 2,
  disabled = false,
  compact = false,
}: {
  label?: string;
  value: T;
  options: Array<{ value: T; label: string; hint?: string; tone?: 'neutral' | 'warn' | 'bad' | 'good' }>;
  onChange: (value: T) => void;
  columns?: number;
  disabled?: boolean;
  compact?: boolean;
}) {
  return (
    <div className={cx('segmented-wrap', disabled && 'is-disabled')}>
      {label && <div className="segmented-label">{label}</div>}
      <div className={cx('segmented', compact && 'segmented-compact')} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {options.map((option) => (
          <button
            type="button"
            key={option.value}
            className={cx('segmented-option', value === option.value && 'is-active', option.tone && `tone-${option.tone}`)}
            onClick={() => onChange(option.value)}
            disabled={disabled}
            aria-pressed={value === option.value}
          >
            <span className="segmented-option-label">{option.label}</span>
            {option.hint && <span className="segmented-option-hint">{option.hint}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Meter({
  label,
  value,
  max = 100,
  display,
  tone = 'lime',
  markers = [],
  note,
}: {
  label: string;
  value: number;
  max?: number;
  display?: string;
  tone?: 'lime' | 'amber' | 'red' | 'cyan' | 'muted';
  markers?: Array<{ value: number; label?: string }>;
  note?: ReactNode;
}) {
  const width = Math.min(100, Math.max(0, (value / Math.max(1, max)) * 100));
  return (
    <div className="meter">
      <div className="meter-head">
        <span>{label}</span>
        <strong>{display ?? `${Math.round(value)}`}</strong>
      </div>
      <div className="meter-track">
        <div className={cx('meter-fill', `tone-${tone}`)} style={{ width: `${width}%` }} />
        {markers.map((marker) => (
          <span
            key={marker.value}
            className="meter-marker"
            style={{ left: `${(marker.value / Math.max(1, max)) * 100}%` }}
            title={marker.label}
          />
        ))}
      </div>
      {note && <div className="meter-note">{note}</div>}
    </div>
  );
}

export function SimpleBar({
  label,
  value,
  max,
  suffix,
  tone = 'lime',
}: {
  label: string;
  value: number;
  max: number;
  suffix?: string;
  tone?: 'lime' | 'amber' | 'red' | 'cyan';
}) {
  const width = Math.min(100, Math.max(0, (value / Math.max(1, max)) * 100));
  return (
    <div className="simple-bar">
      <div className="simple-bar-head">
        <span>{label}</span>
        <span>
          {Math.round(value)}
          {suffix ?? ''}
        </span>
      </div>
      <div className="simple-bar-track">
        <div className={cx('simple-bar-fill', `tone-${tone}`)} style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

export function StageLadder({
  stages,
  current,
  hint,
  compact = false,
}: {
  stages: ReadonlyArray<{ n: number; name: string; blurb: string; short: string }>;
  current: number;
  hint?: ReactNode;
  compact?: boolean;
}) {
  return (
    <ol className={cx('stage-ladder', compact && 'is-compact')}>
      {stages.map((stage) => {
        const status = stage.n < current ? 'passed' : stage.n === current ? 'active' : 'future';
        return (
          <li key={stage.n} className={cx('stage-row', `is-${status}`)}>
            <span className="stage-num">{stage.n}</span>
            <span className="stage-text">
              <span className="stage-name">{stage.name}</span>
              {!compact && <span className="stage-short">{stage.short}</span>}
            </span>
            {!compact && status === 'active' && <span className="stage-blurb">{stage.blurb}</span>}
            {status === 'active' && <span className="stage-active-mark">●</span>}
          </li>
        );
      })}
      {hint && <li className="stage-hint">{hint}</li>}
    </ol>
  );
}

export function Stat({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tone?: 'lime' | 'amber' | 'red' | 'cyan' | 'neutral' | 'warn';
}) {
  return (
    <div className={cx('stat', tone && `tone-${tone}`)}>
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      {sub && <span className="stat-sub">{sub}</span>}
    </div>
  );
}

export function Callout({
  tone = 'neutral',
  title,
  children,
}: {
  tone?: 'neutral' | 'good' | 'warn' | 'bad';
  title?: string;
  children: ReactNode;
}) {
  return (
    <div className={cx('callout', `tone-${tone}`)}>
      {title && <strong>{title}</strong>}
      <div>{children}</div>
    </div>
  );
}

export type IconName =
  | 'lock'
  | 'arrow'
  | 'dice'
  | 'download'
  | 'reset'
  | 'warning'
  | 'check'
  | 'close'
  | 'seed'
  | 'soundOn'
  | 'soundOff'
  | 'setup'
  | 'arena'
  | 'report'
  | 'data'
  | 'job'
  | 'startup'
  | 'ship'
  | 'manageUp'
  | 'layLow'
  | 'document'
  | 'filter'
  | 'mask'
  | 'ask'
  | 'build'
  | 'growth'
  | 'megaphone'
  | 'target'
  | 'partner'
  | 'share'
  | 'bolt';

export function Icon({
  name,
  size = 16,
  className,
}: {
  name: IconName;
  size?: number;
  className?: string;
}) {
  const shared = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.6,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
    'aria-hidden': true,
  };
  switch (name) {
    case 'lock':
      return (
        <svg {...shared}>
          <rect x="5" y="10" width="14" height="10" />
          <path d="M8 10V7a4 4 0 0 1 8 0v3" />
        </svg>
      );
    case 'arrow':
      return (
        <svg {...shared}>
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      );
    case 'dice':
      return (
        <svg {...shared}>
          <rect x="4" y="4" width="16" height="16" />
          <circle cx="9" cy="9" r="1" fill="currentColor" />
          <circle cx="15" cy="15" r="1" fill="currentColor" />
          <circle cx="15" cy="9" r="1" fill="currentColor" />
          <circle cx="9" cy="15" r="1" fill="currentColor" />
        </svg>
      );
    case 'download':
      return (
        <svg {...shared}>
          <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
        </svg>
      );
    case 'reset':
      return (
        <svg {...shared}>
          <path d="M4 10a8 8 0 1 1 2 7M4 4v6h6" />
        </svg>
      );
    case 'warning':
      return (
        <svg {...shared}>
          <path d="M12 3l9 17H3L12 3Z" />
          <path d="M12 9v5M12 17h.01" />
        </svg>
      );
    case 'check':
      return (
        <svg {...shared}>
          <path d="M4 12l5 5L20 6" />
        </svg>
      );
    case 'close':
      return (
        <svg {...shared}>
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      );
    case 'seed':
      return (
        <svg {...shared}>
          <circle cx="12" cy="12" r="8" />
          <path d="M12 4v4M12 16v4M4 12h4M16 12h4" />
        </svg>
      );
    case 'soundOn':
      return (
        <svg {...shared}>
          <path d="M4 10h4l5-4v12l-5-4H4Z" />
          <path d="M16 9.2a4 4 0 0 1 0 5.6M18.4 6.6a8 8 0 0 1 0 10.8" />
        </svg>
      );
    case 'soundOff':
      return (
        <svg {...shared}>
          <path d="M4 10h4l5-4v12l-5-4H4Z" />
          <path d="M16.5 9.5l5 5M21.5 9.5l-5 5" />
        </svg>
      );
    case 'setup':
      return (
        <svg {...shared}>
          <path d="M5 7h14M5 12h14M5 17h14" />
          <circle cx="9" cy="7" r="2.1" fill="currentColor" />
          <circle cx="15" cy="12" r="2.1" fill="currentColor" />
          <circle cx="10" cy="17" r="2.1" fill="currentColor" />
        </svg>
      );
    case 'arena':
      return (
        <svg {...shared}>
          <path d="M8 5.5v13l11-6.5Z" />
        </svg>
      );
    case 'report':
      return (
        <svg {...shared}>
          <path d="M4 20V4M4 20h16" />
          <path d="M8 16v-5M12 16V7M16 16v-3M20 16V9" />
        </svg>
      );
    case 'data':
      return (
        <svg {...shared}>
          <ellipse cx="12" cy="6" rx="7" ry="2.6" />
          <path d="M5 6v6c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6V6" />
          <path d="M5 12v6c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6v-6" />
        </svg>
      );
    case 'job':
      return (
        <svg {...shared}>
          <rect x="3.5" y="7.5" width="17" height="12" rx="1.5" />
          <path d="M9 7.5V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5M3.5 12.5c5.5 2 11.5 2 17 0" />
          <path d="M10.5 13h3" />
        </svg>
      );
    case 'startup':
      return (
        <svg {...shared}>
          <path d="M12 3c3.2 2.1 4.8 5.2 4.8 8.7L12 16l-4.8-4.3C7.2 8.2 8.8 5.1 12 3Z" />
          <circle cx="12" cy="9.5" r="1.7" />
          <path d="M8.8 15.4 6 21l4.2-1.4M15.2 15.4 18 21l-4.2-1.4M10 19.5h4" />
        </svg>
      );
    case 'ship':
      return (
        <svg {...shared}>
          <path d="M12 4v10M8 8l4-4 4 4" />
          <path d="M5 14v5h14v-5" />
        </svg>
      );
    case 'manageUp':
      return (
        <svg {...shared}>
          <path d="M4 5h16v10H9l-4 4v-4H4Z" />
          <path d="M12 12V7.5M9.8 9.7 12 7.5l2.2 2.2" />
        </svg>
      );
    case 'layLow':
      return (
        <svg {...shared}>
          <path d="M3 10c2.4-3.4 5.4-5 9-5s6.6 1.6 9 5c-2.4 2.4-5.4 3.6-9 3.6S5.4 12.4 3 10Z" />
          <circle cx="12" cy="10" r="2.2" />
          <path d="M4 18h16" />
        </svg>
      );
    case 'document':
      return (
        <svg {...shared}>
          <path d="M6 3h8l4 4v14H6Z" />
          <path d="M14 3v4h4M9 11h6M9 14.5h6M9 18h4" />
        </svg>
      );
    case 'filter':
      return (
        <svg {...shared}>
          <path d="M3 5h18l-7 8v6l-4 2v-8Z" />
        </svg>
      );
    case 'mask':
      return (
        <svg {...shared}>
          <path d="M12 3 5 6v5.5c0 4.2 2.8 7.8 7 9.5 4.2-1.7 7-5.3 7-9.5V6Z" />
          <path d="M9 10.5h.01M15 10.5h.01M9.5 14.5c1.6 1.1 3.4 1.1 5 0" />
        </svg>
      );
    case 'ask':
      return (
        <svg {...shared}>
          <path d="M4 4h16v12H9l-5 4Z" />
          <path d="M10 8.6c0-1.1.9-2 2-2s2 .8 2 1.9c0 1.6-2 1.5-2 3" />
          <path d="M12 14.2h.01" />
        </svg>
      );
    case 'build':
      return (
        <svg {...shared}>
          <path d="m14.5 6.5 3-3a4.5 4.5 0 0 1-5.7 5.7L5 16l3 3 6.8-6.8a4.5 4.5 0 0 1 5.7-5.7l-3 3Z" />
          <path d="m4.5 17.5-1 1a1.4 1.4 0 0 0 2 2l1-1" />
        </svg>
      );
    case 'growth':
      return (
        <svg {...shared}>
          <path d="M4 19V5M4 19h16" />
          <path d="m7 15 4-5 4 3 4-7" />
          <path d="M16 6h3v3" />
        </svg>
      );
    case 'megaphone':
      return (
        <svg {...shared}>
          <path d="M4 10v4l4 1 9 4V5L8 9Z" />
          <path d="M17 9a3 3 0 0 1 0 6M8 9v6" />
        </svg>
      );
    case 'target':
      return (
        <svg {...shared}>
          <circle cx="12" cy="12" r="8" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="12" cy="12" r="1" fill="currentColor" />
        </svg>
      );
    case 'partner':
      return (
        <svg {...shared}>
          <circle cx="8.5" cy="12" r="3.5" />
          <circle cx="15.5" cy="12" r="3.5" />
          <path d="M2.5 12h2M19.5 12h2" />
        </svg>
      );
    case 'share':
      return (
        <svg {...shared}>
          <circle cx="6" cy="12" r="2.4" />
          <circle cx="18" cy="6" r="2.4" />
          <circle cx="18" cy="18" r="2.4" />
          <path d="m8.2 10.8 7.6-3.6M8.2 13.2l7.6 3.6" />
        </svg>
      );
    case 'bolt':
      return (
        <svg {...shared}>
          <path d="M13 2 5 14h6l-1 8 8-12h-6Z" />
        </svg>
      );
  }
}

export function LockedTag({ children }: { children: ReactNode }) {
  return (
    <span className="locked-tag">
      <Icon name="lock" size={11} />
      {children}
    </span>
  );
}

export function EmptyState({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="empty-state">
      <div className="empty-mark">∅</div>
      <strong>{title}</strong>
      <p>{children}</p>
    </div>
  );
}
