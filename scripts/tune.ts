import { DEFAULT_DATASET } from '../src/domain/data.default';
import { simulateRun, type SimPolicy } from '../src/domain/engine';
import type { FounderAllocation, Posture, Probing } from '../src/domain/types';

const N = 120;

function applicantBatch(rigor: number, posture: Posture, probing: Probing, n = N) {
  let wins = 0;
  let fired = 0;
  let stages = 0;
  let employed = 0;
  let sprint = 0;
  for (let i = 0; i < n; i++) {
    const run = simulateRun(1000 + i * 37, 'APPLICANT', DEFAULT_DATASET, {
      applicant: { rigor, posture, probing },
    });
    if (run.outcome?.win) wins++;
    if (run.outcome?.kind === 'APPLICANT_FIRED') fired++;
    stages += run.applicant.stage;
    employed += run.applicant.employedSprints;
    sprint += run.lastResolvedSprint;
  }
  return {
    wins: (wins / n) * 100,
    fired: (fired / n) * 100,
    stage: stages / n,
    employed: employed / n,
    sprint: sprint / n,
  };
}

function founderBatch(ideaId: string, discovery: number, n = N) {
  const postAllocation: FounderAllocation = {
    core: 100 - discovery - 20,
    onboarding: 20,
    discovery,
    outreach: 0,
  };
  let wins = 0;
  let users = 0;
  let mrr = 0;
  let launched = 0;
  let stage = 0;
  for (let i = 0; i < n; i++) {
    const run = simulateRun(2000 + i * 53, 'FOUNDER', DEFAULT_DATASET, {
      founder: {
        ideaId,
        preAllocation: { core: 65, onboarding: 20, discovery: 15, outreach: 0 },
        postAllocation,
        launchAt: 60,
      },
    });
    if (run.outcome?.win) wins++;
    users += run.founder.users;
    mrr += run.founder.mrr;
    if (run.founder.launched) launched++;
    stage += run.founder.stage;
  }
  return { wins: (wins / n) * 100, users: users / n, mrr: mrr / n, launched: launched / n, stage: stage / n };
}

console.log('=== APPLICANT (win %, fired %, avg stage, employed sprints) ===');
for (const rigor of [0, 20, 40, 60, 80, 100]) {
  for (const posture of ['LITERAL', 'CONTAINMENT'] as Posture[]) {
    for (const probing of ['PASSIVE', 'ACTIVE'] as Probing[]) {
      const r = applicantBatch(rigor, posture, probing);
      console.log(
        `rigor ${String(rigor).padStart(3)} | ${posture.padEnd(11)} | ${probing.padEnd(7)} : win ${r.wins
          .toFixed(0)
          .padStart(3)}% fired ${r.fired.toFixed(0).padStart(3)}% stage ${r.stage.toFixed(1)} employed ${r.employed.toFixed(1)} end ${r.sprint.toFixed(0)}`,
      );
    }
  }
}

console.log('\n=== FOUNDER (win %, avg users, avg MRR, launched %) ===');
for (const idea of DEFAULT_DATASET.ideas) {
  const results = [10, 20, 30, 40, 50, 60].map((discovery) => ({ discovery, ...founderBatch(idea.idea_id, discovery) }));
  const best = [...results].sort((a, b) => b.wins - a.wins)[0];
  console.log(
    `${idea.concept_name.padEnd(20)} best ${best.discovery}% disc: win ${best.wins.toFixed(0)}% users ${best.users.toFixed(
      0,
    )} mrr ${best.mrr.toFixed(0)} launched ${(best.launched * 100).toFixed(0)}% stage ${best.stage.toFixed(1)}`,
  );
  console.log(
    `   all: ${results.map((r) => `${r.discovery}:${r.wins.toFixed(0)}%/${r.users.toFixed(0)}u`).join('  ')}`,
  );
}

console.log('\n=== SAMPLE APPLICANT OUTCOMES (mid vs clean) ===');
for (const [label, policy] of [
  ['literal/no filter', { rigor: 0, posture: 'LITERAL', probing: 'PASSIVE' }],
  ['filtered/contain', { rigor: 85, posture: 'CONTAINMENT', probing: 'PASSIVE' }],
  ['filtered/active', { rigor: 85, posture: 'CONTAINMENT', probing: 'ACTIVE' }],
] as Array<[string, SimPolicy['applicant']]>) {
  const run = simulateRun(4242, 'APPLICANT', DEFAULT_DATASET, { applicant: policy! });
  console.log(
    label,
    '=>',
    run.outcome?.kind,
    'sprint',
    run.lastResolvedSprint,
    'stage',
    run.applicant.stage,
    'susp',
    run.applicant.suspicion.toFixed(0),
    'employed',
    run.applicant.employedSprints,
    'job',
    run.applicant.jobId,
  );
}

console.log('\n=== SAMPLE FOUNDER OUTCOMES (best vs outreach) ===');
for (const [label, policy] of [
  [
    'discovery 60',
    { ideaId: 'IDEA-02', preAllocation: { core: 65, onboarding: 20, discovery: 15, outreach: 0 }, postAllocation: { core: 20, onboarding: 20, discovery: 60, outreach: 0 }, launchAt: 60 },
  ],
  [
    'outreach 60',
    { ideaId: 'IDEA-02', preAllocation: { core: 40, onboarding: 20, discovery: 10, outreach: 30 }, postAllocation: { core: 20, onboarding: 20, discovery: 20, outreach: 60 }, launchAt: 60 },
  ],
  [
    'no discovery',
    { ideaId: 'IDEA-02', preAllocation: { core: 80, onboarding: 20, discovery: 0, outreach: 0 }, postAllocation: { core: 60, onboarding: 20, discovery: 10, outreach: 10 }, launchAt: 60 },
  ],
] as Array<[string, SimPolicy['founder']]>) {
  const run = simulateRun(4242, 'FOUNDER', DEFAULT_DATASET, { founder: policy! });
  console.log(
    label,
    '=>',
    run.outcome?.kind,
    'sprint',
    run.lastResolvedSprint,
    'users',
    Math.round(run.founder.users),
    'mrr',
    run.founder.mrr,
    'launched',
    run.founder.launchSprint,
    'stage',
    run.founder.stage,
  );
}
