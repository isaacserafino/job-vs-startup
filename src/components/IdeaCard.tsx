import type { StartupIdea } from '../domain/types';
import { DISCIPLINE_LABELS } from '../domain/types';
import { channelFit, ideaArpu, ideaScore, marketVolatility } from '../domain/metrics';
import { formatMoney, formatPct } from '../lib/format';
import { Chip, SimpleBar } from './ui';

export function IdeaCard({
  idea,
  onSelect,
  selected = false,
}: {
  idea: StartupIdea;
  onSelect?: (id: string) => void;
  selected?: boolean;
}) {
  const fit = channelFit(idea);
  const arpu = ideaArpu(idea);
  const volatility = marketVolatility(idea);
  const score = ideaScore(idea);
  const badFit = idea.persuasion_dependency_score > 0.5 || idea.primary_discovery_channel === 'STANDALONE_WEB_APP';

  return (
    <article className={`idea-card${selected ? ' is-selected' : ''}`}>
      <div className="idea-card-top">
        <div>
          <div className="job-company">{DISCIPLINE_LABELS[idea.primary_discovery_channel]} · {formatMoney(arpu)} / user / mo</div>
          <h3>{idea.concept_name}</h3>
        </div>
        <Chip tone={badFit ? 'warn' : 'accent'}>FIT {formatPct(score)}</Chip>
      </div>

      {idea.blurb && <p className="idea-blurb">{idea.blurb}</p>}

      <div className="idea-metrics">
        <SimpleBar label="Problem clarity" value={idea.target_problem_clarity * 100} max={100} suffix="%" tone="cyan" />
        <SimpleBar label="Self-serve onboarding" value={idea.self_serve_onboarding_fit * 100} max={100} suffix="%" tone="lime" />
        <SimpleBar label="Persuasion dependency" value={idea.persuasion_dependency_score * 100} max={100} suffix="%" tone="red" />
      </div>

      <div className="idea-flags">
        <Chip tone="neutral">PASSIVE FIT {formatPct(fit)}</Chip>
        <Chip tone={volatility.label === 'High' ? 'warn' : 'neutral'}>
          MARKET VOLATILITY: {volatility.label.toUpperCase()}
        </Chip>
        {idea.persuasion_dependency_score > 0.5 && <Chip tone="bad">REQUIRES CHARM</Chip>}
      </div>

      {onSelect && (
        <button type="button" className="btn btn-ghost idea-select" onClick={() => onSelect(idea.idea_id)}>
          {selected ? 'Selected' : 'Choose this build'} <span className="btn-glyph">→</span>
        </button>
      )}
    </article>
  );
}
