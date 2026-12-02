import { Icon } from './ui';

/**
 * The primary call to action. Deliberately over-engineered: this run is not a
 * casual click, it is an irreversible commitment to a 26-sprint clock.
 */
export function ButtonMimic({
  onClick,
  label,
  hint,
}: {
  onClick: () => void;
  label: string;
  hint?: string;
}) {
  return (
    <button type="button" className="cta-button" onClick={onClick}>
      <span className="cta-copy">
        <span className="cta-label">{label}</span>
        {hint && <span className="cta-hint">{hint}</span>}
      </span>
      <span className="cta-glyph">
        <Icon name="arrow" size={18} />
      </span>
    </button>
  );
}
