import { cx } from '../lib/format';
import { setSoundEnabled, useSoundEnabled } from '../lib/sound';
import { Icon } from './ui';

export function SoundToggle() {
  const enabled = useSoundEnabled();
  return (
    <button
      type="button"
      className={cx('btn', 'btn-ghost', 'btn-icon', 'sound-toggle', enabled && 'is-active')}
      aria-pressed={enabled}
      aria-label={enabled ? 'Mute interface sound' : 'Enable interface sound'}
      title={enabled ? 'Sound on · click to mute' : 'Sound off · click to enable'}
      onClick={() => setSoundEnabled(!enabled)}
    >
      <Icon name={enabled ? 'soundOn' : 'soundOff'} size={16} />
    </button>
  );
}
