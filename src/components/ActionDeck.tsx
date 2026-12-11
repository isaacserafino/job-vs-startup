import { cx } from '../lib/format';
import { Icon, type IconName } from './ui';

export interface ActionChoice<T extends string> {
  value: T;
  label: string;
  hint?: string;
  icon: IconName;
  meta?: string;
  tone?: 'lime' | 'cyan' | 'amber' | 'red';
  bar?: [number, number, number, number];
}

export function ActionDeck<T extends string>({
  label,
  options,
  value,
  onChange,
  columns = 2,
}: {
  label?: string;
  options: ReadonlyArray<ActionChoice<T>>;
  value: T | null;
  onChange: (value: T) => void;
  columns?: 2 | 3;
}) {
  return (
    <div className="action-block">
      {label && <div className="action-label">{label}</div>}
      <div className={cx('action-deck', `cols-${columns}`)} role="group" aria-label={label}>
        {options.map((option) => {
          const active = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              className={cx('action-card', active && 'is-active', option.tone && `tone-${option.tone}`)}
              onClick={() => onChange(option.value)}
              aria-pressed={active}
            >
              <span className="action-card-top">
                <span className="action-icon">
                  <Icon name={option.icon} size={19} />
                </span>
                {option.meta && <span className="action-meta">{option.meta}</span>}
              </span>
              <span className="action-copy">
                <strong>{option.label}</strong>
                {option.hint && <span>{option.hint}</span>}
              </span>
              {option.bar && (
                <span className="action-bars" aria-hidden="true">
                  {option.bar.map((part, index) => (
                    <span key={index} style={{ flexGrow: part }} className={`bar-${index}`} />
                  ))}
                </span>
              )}
              <span className="action-check" aria-hidden="true">
                {active ? <Icon name="check" size={11} /> : null}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
