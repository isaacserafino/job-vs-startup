import type { HazardKind, JobDescription, StartupIdea, Track } from './types';
import type { RNG } from './rng';

export interface Copy {
  title: string;
  body: string;
}

function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ''));
}

/** Recurring colleagues keep incidents from reading like anonymous random rolls. */
const COLLEAGUES = [
  'Deborah from People Ops',
  'Kyle, your skip-level',
  'Priya, Staff Engineer',
  'Brendan in Platform',
  'the new Chief of Staff',
  'Todd from Security',
];

const BUILDERS = ['Chad', 'Brett', 'Megan from growth', 'Dana', 'Todd'];

const HAZARD_COPY: Record<Exclude<HazardKind, never>, Copy[]> = {
  STATUS_THREAT: [
    {
      title: 'Pull request enters social review',
      body: 'Approved on the merits in four minutes. Now open for six days pending a discussion about "team standards."',
    },
    {
      title: 'Code ownership expands without notice',
      body: '{name} has scheduled a sync to align on "ownership boundaries." The boundaries now include your work.',
    },
    {
      title: 'Architecture described as intimidating',
      body: 'Your design was called "efficient" in the meeting and "a little intimidating" in the follow-up. Both descriptions are now performance feedback.',
    },
    {
      title: 'Commit history forwarded with context',
      body: 'Someone sent your commit history to the manager under the subject line "context." No further context was attached.',
    },
    {
      title: 'A style guide appears overnight',
      body: 'It forbids the exact pattern you shipped last sprint. The document has one reviewer and no author.',
    },
  ],
  SHADOW_SUPERIOR: [
    {
      title: 'Your nominal peer reviews the VP',
      body: '{name} has a recurring 1:1 with the VP. The notes are confidential, except for the part where your name appears beside the word "tone."',
    },
    {
      title: 'Decision disappears into backchannel',
      body: 'You asked your peer for a decision. They said they would "socialize it." Twenty minutes later, your edit access to the planning doc was removed.',
    },
    {
      title: 'The org chart is not the access model',
      body: 'The org chart says "peer." The calendar says "reviewer." The Slack permissions say "admin."',
    },
    {
      title: 'Private message, public consequence',
      body: 'Your equal forwarded a private message to your manager. You know because your manager quoted it back to you verbatim.',
    },
    {
      title: 'Flat team, vertical veto',
      body: 'A "flat team" has one person who can veto anything and no title explaining why.',
    },
  ],
  LEAD_BAIT_SWITCH: [
    {
      title: 'The lead role is reorganized in place',
      body: 'You now own the tickets, the incidents, and the accountability. The roadmap belongs to someone with a more strategic calendar.',
    },
    {
      title: 'Your support engineer assigns you work',
      body: 'The junior engineer assigned to "support" you has started assigning you tickets. {name} confirms this is "a growth opportunity."',
    },
    {
      title: 'Job description versus current ticket',
      body: 'Job description: technical direction. Current ticket: rename the button, then wait for review from the person who wrote the ticket.',
    },
    {
      title: 'Accountability without authority',
      body: 'The system design is yours to defend in the postmortem. The decisions were made in a meeting you were not invited to.',
    },
    {
      title: 'Title retains the word Lead',
      body: 'Your title still says Lead. Your calendar says "implementation support." The compensation band has not been updated either.',
    },
  ],
  LITERAL_COMPLIANCE_TRAP: [
    {
      title: 'The directive was rhetorical',
      body: 'You increased AI tool adoption across all tickets, as directed. The directive was apparently rhetorical in the region where it counted.',
    },
    {
      title: 'Written policy was not policy',
      body: 'You followed the written policy. The written policy was not the policy. The unwritten policy has no version history.',
    },
    {
      title: 'Radical transparency, selectively received',
      body: '{name} asked for "radical transparency." Your status update is now evidence in a conversation about judgment.',
    },
    {
      title: 'The spec was a placeholder',
      body: 'You shipped exactly what the spec said. The spec was a placeholder. Everyone else knew. Nobody wrote it down.',
    },
    {
      title: 'Move fast, then explain',
      body: 'A VP said "move fast." You moved fast. A compliance review is now asking who authorized it.',
    },
  ],
  BACKCHANNEL_AMBUSH: [
    {
      title: 'Neutral question classified as combative',
      body: 'You asked why the architecture adds 400ms of latency. {name} logged the question as "combative." The latency remains.',
    },
    {
      title: 'Clarification forwarded with three question marks',
      body: 'A direct question was forwarded to your manager with the word "tone" attached. The technical answer never arrived.',
    },
    {
      title: 'Answered in public, addressed in private',
      body: 'Your question was answered in the channel and discussed in a meeting you were not in. Both answers were different.',
    },
    {
      title: 'Removed from the safe space',
      body: 'Someone created a channel called "team-health" and removed you from it. The description says "safe space."',
    },
    {
      title: 'Screenshot without the paragraph before it',
      body: 'Your written question was screenshotted. The screenshot does not include the paragraph before it, which was polite.',
    },
  ],
};

export function hazardCopy(kind: HazardKind, rng: RNG, job: JobDescription): Copy {
  const base = rng.pick(HAZARD_COPY[kind]);
  const company = job.company_name ?? 'the company';
  const name = rng.pick(COLLEAGUES);
  return {
    title: fill(base.title, { company }),
    body: fill(base.body, { company, role: job.title, name }),
  };
}

const SEARCH_EMPTY = [
  'The filter held. No offers passed. The sprint was spent reading job descriptions for tells.',
  'Zero roles cleared the screen this sprint. The market is not empty; it is just mostly noise.',
  'No offers. On the plus side, no interviews with a "Chief People Officer" about culture fit.',
  'The pipeline returned nothing. Somewhere, an ATS marked a perfect match as "not a culture add."',
];

const SEARCH_OFFERS = [
  '{n} roles passed the screen. The interviews will be technically easy. That is not where the risk lives.',
  '{n} offers of conversation. Every hiring manager has described the team as "low ego."',
  '{n} roles cleared the filter. At least one org chart is lying politely.',
  '{n} matches. The salary bands are visible; the power structure is not.',
];

const STAGE_UP_APPLICANT: Record<number, Copy> = {
  1: {
    title: 'Friction enters the record',
    body: 'A review is late. A greeting is shorter. Nothing is written down, which is how you know it is official.',
  },
  2: {
    title: 'Managerial intervention scheduled',
    body: 'A 1:1 has appeared on your calendar with no agenda. The topic is "alignment." Alignment with what remains unstated.',
  },
  3: {
    title: 'Performance improvement plan issued',
    body: 'The document cites "collaboration" and "communication style." It does not cite a single defect. Scope is removed effective immediately.',
  },
  4: {
    title: 'Termination, zero defects',
    body: 'You are being managed out. The code is clean, the systems are stable, and the exit is described as "a mutual decision."',
  },
};

const STAGE_DOWN_APPLICANT: Record<number, Copy> = {
  0: {
    title: 'The record cools',
    body: 'Suspicion has fallen below the level where anyone remembers why they were annoyed. This is the closest thing to forgiveness available.',
  },
  1: {
    title: 'PIP cleared',
    body: 'The improvement plan is closed. Nobody acknowledges it happened. Your scope is returned in a spreadsheet with a new owner.',
  },
};

export function applicantStageCopy(stage: number, direction: 'up' | 'down'): Copy {
  if (direction === 'down') return STAGE_DOWN_APPLICANT[stage] ?? STAGE_UP_APPLICANT[stage];
  return STAGE_UP_APPLICANT[stage];
}

export function searchCopy(rng: RNG, offerCount: number): Copy {  if (offerCount === 0) {
    return { title: 'No offers cleared the filter', body: rng.pick(SEARCH_EMPTY) };
  }
  const copy = rng.pick(SEARCH_OFFERS);
  return { title: 'Search results', body: fill(copy, { n: offerCount }) };
}

export function offerAcceptedCopy(job: JobDescription): Copy {
  return {
    title: `Offer accepted: ${job.title}`,
    body: `You are now employed at ${job.company_name ?? 'the company'}. The codebase is tractable. The org chart is the actual production system.`,
  };
}

export function reorgCopy(rng: RNG): Copy {
  return {
    title: rng.pick([
      'Reorganization announced',
      'Skip-level leadership reshuffle',
      'Budget review creates new gravity',
      'Your department is now a "pillar"',
    ]),
    body: rng.pick([
      'A reorg has moved your team under a director who has not met a customer since 2019. Suspicion rises for reasons unrelated to your work.',
      'Your skip-level changed. The new skip-level has a "communication initiative." Attendance is mandatory and unmeasured.',
      'A budget panic has converted your architecture review into a headcount discussion. The system is fine; the atmosphere is not.',
      'The company has reorganized around "ownership." You own more work and fewer decisions.',
    ]),
  };
}

export function resignationCopy(rng: RNG): Copy {
  return {
    title: 'Voluntary exit filed',
    body: rng.pick([
      'You resigned. The notice period is two weeks of performative enthusiasm and one exit interview about "belonging."',
      'You resigned before the PIP could finish. HR describes it as "mutual," which is the only creative writing the company funds.',
      'You resigned. Your final ticket was closed as "won\'t fix." So was the role, effectively.',
    ]),
  };
}

const LIP_SERVICE = [
  '"This sounds amazing. Let me know the second it launches." — someone who will not install it.',
  '"Huge if true. I know a ton of people who need this." — no names were provided.',
  '"You should talk to my friend, he\'s in that space." The friend is not in that space.',
  '"I\'d definitely pay for this." They will not pay for this.',
  '"The market is ready for this." The market is at lunch.',
  '"Send it to me when it\'s live." This is the entire distribution plan they have offered.',
];

const HOSTILE = [
  '"This already exists." The named product does something adjacent and costs forty times more.',
  '"Have you tried Excel?" A stranger has solved your category with a spreadsheet and contempt.',
  '"I don\'t really get it." The feature list is on the page they are commenting on.',
  '"This is just [unrelated tool]." The unrelated tool does not perform the core function.',
  '"Seems like a solution looking for a problem." They have not opened the demo.',
  '"Who is this for?" The landing page has one sentence and a price.',
  '"So it\'s like ChatGPT but worse?" It is not like ChatGPT at all, which was the point of the page.',
];

const GROWTH = [
  '{n} active users. All of them arrived through search terms that suggest mild desperation.',
  '{n} users. Retention is a number you now check before email.',
  '{n} users and ${mrr} MRR. The graph is no longer flat, which is technically a rounding error.',
  'A user found you on page two of search results. This is the entire marketing department.',
  'Someone linked your tool in a forum thread about a different tool. You will take it.',
  '{n} users. One of them has filed a feature request. This is called product-market fit by people who need it to be.',
];

const PARTNER = [
  'Non-technical co-founder acquired. {name} takes 15% equity. First contribution: a Notion page titled "Growth Ideas."',
  'Your new growth partner, {name}, has "been thinking a lot about positioning." The product remains unchanged.',
  'Co-founder onboarding complete. {name} has requested a brand workshop before touching distribution.',
  'A growth advisor named {name} has joined on a "sweat equity" basis. The sweat is scheduled for next quarter.',
];

const GHOST = [
  '{name} has not been online in nine days. Their last message was "cooking something big."',
  '{name}\'s calendar is full. Their contribution to the dashboard is an empty column called "viral loop."',
  'Equity vesting continues. {name} has stopped attending standup. Operational output does not.',
  '{name} has pivoted to a new idea. Your project is now described as "the previous thing we learned from."',
];

const POST_MORTEM = [
  'Contact: "Why didn\'t you tell me? I would have used it!" They were told. They did not use it.',
  'Contact: "You stopped right before it was going to take off." The graph suggests otherwise.',
  'Inbox: "I would have helped if you\'d asked differently." No specific help is offered.',
  'A former colleague asks for the source code "for inspiration."',
  'Contact: "You need to do marketing." This is the first actionable feedback and it arrived after the time-box.',
];

export function lipServiceCopy(rng: RNG, idea: StartupIdea): Copy {
  return {
    title: 'Encouragement without a click',
    body: fill(rng.pick(LIP_SERVICE), { idea: idea.concept_name }),
  };
}

export function launchCopy(rng: RNG): Copy {
  return {
    title: 'Launched into the void',
    body: rng.pick([
      'Product deployed. Uptime 100%. Signups: 0. The void is technically a clean environment.',
      'Launch post published. It reached 43 people, 12 of whom work at your old company.',
      'The deploy succeeded. The announcement was seen by three bots and one relative.',
      'Production is live and fully functional. The market has not noticed, which is currently the preferred outcome.',
    ]),
  };
}

export function hostileCopy(rng: RNG): Copy {
  return { title: 'Unsolicited market research', body: rng.pick(HOSTILE) };
}

export function growthCopy(rng: RNG, users: number, mrr: number): Copy {
  return {
    title: `${Math.round(users)} users`,
    body: fill(rng.pick(GROWTH), { n: Math.round(users), mrr: Math.round(mrr) }),
  };
}

export function partnerCopy(rng: RNG): Copy {
  return { title: 'Growth partner acquired', body: fill(rng.pick(PARTNER), { name: rng.pick(BUILDERS) }) };
}

export function ghostCopy(rng: RNG): Copy {
  return { title: 'Co-founder status: offline', body: fill(rng.pick(GHOST), { name: rng.pick(BUILDERS) }) };
}

export function postMortemCopy(rng: RNG): Copy {
  return { title: 'Post-mortem correspondence', body: rng.pick(POST_MORTEM) };
}

export function founderStageCopy(stage: number, rng: RNG): Copy {
  switch (stage) {
    case 1:
      return {
        title: 'Lip service mirage',
        body: rng.pick([
          'Three contacts have described the concept as "a no-brainer." None have visited the landing page.',
          'Your network is enthusiastic in direct proportion to how little they intend to use the product.',
          'The encouragement is real. The demand is hypothetical. The distinction is not visible from inside the feedback.',
        ]),
      };
    case 2:
      return {
        title: 'Launch void',
        body: rng.pick([
          'The product works. The market is silent. Silence is not a bug report.',
          'Zero installs. The analytics dashboard is a flat line with excellent uptime.',
          'You have built a fully functional product for an audience that does not know it exists and would not search for it.',
        ]),
      };
    case 3:
      return {
        title: 'Partner trap engaged',
        body: 'Equity has been allocated. Growth has not. The co-founder is now a line item in the cap table and a blank in the standup notes.',
      };
    default:
      return {
        title: 'Code graveyard',
        body: 'The time-box has expired on a working product with no active users. The code is clean. The market never arrived.',
      };
  }
}

export function marketVoidCopy(rng: RNG): Copy {
  return {
    title: 'Market feedback: hostile by default',
    body: rng.pick(HOSTILE),
  };
}

export function postMortemEventCopy(rng: RNG): Copy {
  return postMortemCopy(rng);
}

const CONTRACT_MET: Record<Track, string[]> = {
  APPLICANT: [
    'Objective cleared. {reward}. The room did not notice, which is the ideal outcome.',
    'Contract cleared. {reward}. Someone has already assumed it was easy.',
    'Done. {reward}. Your manager described it as "expected," which is the local dialect for praise.',
    'The sprint objective cleared. {reward}. Nobody scheduled a meeting about your potential.',
  ],
  FOUNDER: [
    'Contract cleared. {reward}. The graph moved for reasons you can almost explain.',
    'Objective met. {reward}. One stranger used the product and did not ask for a demo.',
    'Done. {reward}. The dashboard has stopped looking like a mood board.',
    'The contract cleared. {reward}. A user returned without being reminded, which is technically a movement.',
  ],
};

const CONTRACT_MISSED: Record<Track, string[]> = {
  APPLICANT: [
    'The contract expired. The work was real; the visibility was not.',
    'Objective missed. A meeting was added to discuss "alignment," which is where the time went.',
    'The sprint did not clear the bar. The bar has been moved, but not in a way anyone wrote down.',
    'Contract missed. Your effort has been converted into a learning, which cannot be spent on rent.',
  ],
  FOUNDER: [
    'The contract expired. The product is stable; the graph is a flat line with good uptime.',
    'Objective missed. The market did not reject the product; it did not open the email.',
    'The sprint did not clear the bar. A user has suggested the app would be great "with a mobile version."',
    'Contract missed. The dashboard remains a mood board with slightly better typography.',
  ],
};

const MOMENTUM: Record<Track, string[]> = {
  APPLICANT: [
    'The streak is now visible. Your manager has scheduled a skip-level to find out what you are hiding.',
    'Momentum. Someone described you as "low maintenance" in a tone that sounds like a diagnosis.',
    'The streak is on the record. A peer has started copying your meeting summaries without attribution.',
    'Momentum. You are now the person others cite when explaining why the team is "actually fine."',
  ],
  FOUNDER: [
    'The streak is visible. A user returned voluntarily. Nobody has asked for a demo.',
    'Momentum. Two users told a third user. The third user has not told anyone, but the chain exists.',
    'The graph is doing something that is not a straight line. An investor would call this "early signal."',
    'Momentum. Someone linked the product in a thread about an unrelated problem. You will take it.',
  ],
};

export function contractCopy(
  track: Track,
  met: boolean,
  rewardLabel: string,
  momentum: number,
  rng: RNG,
): Copy {
  if (met) {
    return {
      title: `Contract cleared · momentum ×${momentum}`,
      body: fill(rng.pick(CONTRACT_MET[track]), { reward: rewardLabel }),
    };
  }
  return {
    title: 'Sprint contract missed',
    body: rng.pick(CONTRACT_MISSED[track]),
  };
}

export function momentumCopy(track: Track, streak: number, rng: RNG): Copy {
  return {
    title: `Momentum ×${streak}`,
    body: rng.pick(MOMENTUM[track]),
  };
}
