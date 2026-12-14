import type { RunState } from '../domain/types';
import { formatMoney, formatNumber } from './format';
import { TRACK_LABEL } from './labels';

export type ShareStatus = 'idle' | 'shared' | 'copied' | 'cancelled' | 'failed';

/** A compact, spoiler-light result card players can paste anywhere. */
export function shareSummary(run: RunState): string {
  const track = TRACK_LABEL[run.config.playerTrack];
  const outcome = run.outcome;

  if (!outcome) {
    return `Job vs. Startup — ${track} · sprint ${run.sprint}/26 · seed ${run.config.seed}\nCan you outlive the org chart?`;
  }

  const stats =
    run.config.playerTrack === 'APPLICANT'
      ? `${run.applicant.employedSprints} employed sprints · stage ${run.applicant.stage} · ${Math.round(
          run.applicant.suspicion,
        )} suspicion`
      : `${formatNumber(run.founder.users)} active users · ${formatMoney(run.founder.mrr)} MRR`;
  const streak = (run.bestMomentum ?? 0) > 0 ? ` · best streak ×${run.bestMomentum}` : '';

  return [
    `Job vs. Startup — ${track} · ${outcome.title} (${outcome.grade})`,
    outcome.headline,
    `${stats}${streak} · sprint ${outcome.sprint}/26 · seed ${run.config.seed}`,
    'Can you outlive the org chart?',
  ].join('\n');
}

export async function shareRun(run: RunState): Promise<ShareStatus> {
  const text = shareSummary(run);
  const url = typeof window === 'undefined' ? undefined : `${window.location.origin}${window.location.pathname}`;

  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({ title: 'Job vs. Startup', text, url });
      return 'shared';
    } catch (error) {
      if ((error as { name?: string } | null)?.name === 'AbortError') return 'cancelled';
    }
  }

  const payload = url ? `${text}\n${url}` : text;
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(payload);
      return 'copied';
    } catch {
      // Fall through to the legacy copy path.
    }
  }

  try {
    const area = document.createElement('textarea');
    area.value = payload;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    document.execCommand('copy');
    document.body.removeChild(area);
    return 'copied';
  } catch {
    return 'failed';
  }
}
