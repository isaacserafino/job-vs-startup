import { useMemo, useState } from 'react';
import type { SimEvent } from '../domain/types';
import { cx } from '../lib/format';
import { Chip } from './ui';

type Filter = 'all' | 'you' | 'rival' | 'world';

const FILTERS: Array<{ key: Filter; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'you', label: 'Your track' },
  { key: 'rival', label: 'Counterfactual' },
  { key: 'world', label: 'World' },
];

function actorLabel(actor: SimEvent['actor']): string {
  if (actor === 'player') return 'YOU';
  if (actor === 'rival') return 'COUNTERFACTUAL';
  return 'WORLD';
}

export function EventFeed({ events, compact = false }: { events: SimEvent[]; compact?: boolean }) {
  const [filter, setFilter] = useState<Filter>('all');
  const filtered = useMemo(() => {
    const matching = events.filter((event) => {
      if (filter === 'all') return true;
      if (filter === 'you') return event.actor === 'player';
      if (filter === 'rival') return event.actor === 'rival';
      return event.actor === 'world';
    });
    return [...matching].reverse().slice(0, compact ? 40 : 120);
  }, [events, filter, compact]);

  return (
    <div className="event-feed">
      <div className="event-feed-head">
        <div>
          <div className="eyebrow">The record</div>
          <h3>Event log</h3>
        </div>
        <div className="feed-filters" role="tablist" aria-label="Filter events">
          {FILTERS.map((entry) => (
            <button
              key={entry.key}
              type="button"
              role="tab"
              aria-selected={filter === entry.key}
              className={cx('feed-filter', filter === entry.key && 'is-active')}
              onClick={() => setFilter(entry.key)}
            >
              {entry.label}
            </button>
          ))}
        </div>
      </div>
      <div className={cx('event-list', compact && 'is-compact')}>
        {filtered.length === 0 && <div className="event-empty">Nothing recorded under this filter yet.</div>}
        {filtered.map((event) => (
          <article key={event.id} className={cx('event', `event-${event.tone}`, `event-actor-${event.actor}`)}>
            <div className="event-rail">
              <span className="event-sprint">S{String(event.sprint).padStart(2, '0')}</span>
              <span className="event-dot" />
            </div>
            <div className="event-body">
              <div className="event-meta">
                <Chip tone={event.actor === 'player' ? 'accent' : event.actor === 'rival' ? 'neutral' : 'neutral'}>
                  {actorLabel(event.actor)}
                </Chip>
                {event.tags?.slice(0, 2).map((tag) => (
                  <span key={tag} className="event-tag">
                    {tag.replaceAll('-', ' ')}
                  </span>
                ))}
              </div>
              <h4>{event.title}</h4>
              <p>{event.body}</p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
