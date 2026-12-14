import { useEffect, useState } from 'react';
import type { RunState } from '../domain/types';
import { cx } from '../lib/format';
import { shareRun, type ShareStatus } from '../lib/share';
import { Icon } from './ui';

export function ShareButton({
  run,
  className,
  label = 'Share result',
}: {
  run: RunState;
  className?: string;
  label?: string;
}) {
  const [status, setStatus] = useState<ShareStatus>('idle');

  useEffect(() => {
    if (status === 'idle' || status === 'cancelled') return;
    const timer = window.setTimeout(() => setStatus('idle'), 2400);
    return () => window.clearTimeout(timer);
  }, [status]);

  const text =
    status === 'shared'
      ? 'Shared'
      : status === 'copied'
        ? 'Copied'
        : status === 'failed'
          ? 'Copy failed'
          : label;

  return (
    <button
      type="button"
      className={cx('btn', 'btn-ghost', className, status === 'copied' && 'is-active')}
      onClick={() => {
        void shareRun(run).then(setStatus);
      }}
      aria-live="polite"
    >
      <Icon name={status === 'shared' || status === 'copied' ? 'check' : 'share'} size={14} />
      {text}
    </button>
  );
}
