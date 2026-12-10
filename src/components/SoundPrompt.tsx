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
        <Icon name="soundOn" size={17} />
      </span>
      <div className="sound-prompt-copy">
        <strong>Sound is off</strong>
        <span>Cues are muted until you ask for them.</span>
      </div>
      <button
        type="button"
        className="btn btn-primary btn-small sound-prompt-enable"
        onClick={() => setSoundEnabled(true)}
      >
        Turn on
      </button>
      <button
        type="button"
        className="sound-prompt-dismiss"
        aria-label="Dismiss sound suggestion"
        onClick={() => {
          setDismissed(true);
          writeDismissed();
        }}
      >
        <Icon name="close" size={14} />
      </button>
    </section>
  );
}
