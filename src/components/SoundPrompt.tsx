import { useState } from 'react';
import { setSoundEnabled, useSoundEnabled } from '../lib/sound';
import { Icon } from './ui';

const DISMISS_KEY = 'affs.sound.prompt.v1';

function readDismissed() {
  try {
    return localStorage.getItem(DISMISS_KEY) === 'dismissed';
  } catch {
    return false;
  }
}

function writeDismissed() {
  try {
    localStorage.setItem(DISMISS_KEY, 'dismissed');
  } catch {
    // The prompt can reappear if storage is unavailable; nothing else breaks.
  }
}

export function SoundPrompt() {
  const enabled = useSoundEnabled();
  const [dismissed, setDismissed] = useState(readDismissed);

  if (enabled || dismissed) return null;

  return (
    <section className="sound-prompt" aria-label="Sound suggestion">
      <span className="sound-prompt-icon" aria-hidden="true">
        <Icon name="soundOn" size={18} />
      </span>
      <div className="sound-prompt-copy">
        <strong>Sound is off.</strong>
        <span>
          The simulator is silent by default. Turn on the restrained cue layer for sprint resolves,
          escalations, and outcomes.
        </span>
      </div>
      <div className="sound-prompt-actions">
        <button
          type="button"
          className="btn btn-primary btn-small sound-prompt-enable"
          onClick={() => setSoundEnabled(true)}
        >
          <Icon name="soundOn" size={14} />
          Turn sound on
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-small"
          onClick={() => {
            setDismissed(true);
            writeDismissed();
          }}
        >
          Not now
        </button>
      </div>
    </section>
  );
}
