# Job vs. Startup

A local-first, seed-deterministic, 26-sprint game about one binary decision: take the job, or build the thing.

Technical execution is treated as solved. Everything that remains — reading the room, surviving a reorg, finding a market that already wants the product — is the game. The tone is satirical; the numbers are not.

## Quick start

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`). The interface is mobile-first: full-bleed on a phone, and a wider multi-column workspace on desktop.

There is no backend and no account. Datasets and the active run live in `localStorage`; they never leave the browser. Production builds include Vercel Web Analytics, which records anonymous page views so usage can be measured.

### Install and offline

The production build is a PWA with a manifest, local icons, and an app-shell service worker. Use the browser's install action (or the **Install** button when offered). After the first production visit, the shell and hashed assets are cached for offline use.

The app shell still works offline after the first production visit. Analytics requests simply fail while offline and do not block play.

Sound is **off by default**. A dismissible prompt offers to turn it on; the speaker button in the header toggles subtle synthesized cues. The preference stays local.

```bash
npm run build      # typecheck + production build into dist/
npm run preview    # serve the production build
npm run typecheck  # TypeScript only
npm run simtest    # headless balance sweep (120 seeds per policy)
```

## How a run works

1. Pick a track and a numeric seed.
2. Each sprint opens with a **sprint contract**: one visible objective with a concrete reward.
3. Resolve 26 two-week sprints, choosing one discrete action set each time.
4. A deterministic rival plays the opposite track in parallel. You cannot control it, only outlive it.
5. After each sprint, a result card shows the deltas, the contract verdict, and the incident that changed them.
6. Clear contracts back-to-back to build **momentum**. Every third consecutive clear pays a milestone bonus.
7. When the run concludes, open the report for a timeline, sensitivity lab, and dataset-level recommendation — or share the result card.

Every random draw comes from named RNG streams keyed by the seed, so the same seed, dataset, and decisions always reproduce the same run. Change a decision and the divergence is policy, not luck.

### The Job

Getting hired is easy. Staying is the game.

- **Search filter** trades pipeline volume for cleaner rooms.
- **Interview style**: literal versus containment, passive versus active questioning.
- **Sprint focus** after accepting an offer: `Ship`, `Manage up`, `Lay low`, or `Document`. Focus changes incident probability, hazard mix, delivery drift, and suspicion.
- **Sprint contracts** alternate between refilling the pipeline, landing an offer, holding suspicion, shipping real delivery, avoiding incidents, and not escalating. Clear them for small rewards and momentum.
- Stages run `Clean onboarding → Subtle social friction → Managerial intervention → Bureaucratic containment → Termination`.
- Suspicion thresholds are 22 / 46 / 72 / 100. Escalation is capped at one stage per sprint; Stage 3 starts a four-sprint PIP clock.
- **Win at sprint 26**: still employed at Stage 0 or 1 with at least 20 employed sprints. Resigning resets the stage but burns time.

### The Startup

Building is easy. Getting users is the game.

- Choose one idea from the dataset, each with channel fit, problem clarity, monetization, and fixed market luck.
- Build to at least 50%, then launch explicitly.
- After launch, choose a playbook across **core quality**, **onboarding**, **passive discovery**, and **outreach**:
  - Core and onboarding are maintenance assets. Starve them and churn rises.
  - Passive discovery compounds and does not require persuasion.
  - Outreach produces warm words and inflated hype, not retained users.
  - The one-time co-founder offer is a trap. It always fails.
- **Sprint contracts** ask for build progress, launch, net growth, the next user milestone, or an activation lift. Clear them for small rewards and momentum.
- **Win before sprint 26**: more than 100 active users and more than $1,000 MRR.

### Deliberately out of scope

No burn, runway, fundraising, or unit economics. No cards, gacha, or loot. No soft-skill upgrades. No career pivots. The game is about structural fit and friction, not financial planning.

## Data room

The **Data** screen edits three JSON corpora:

- `work_history` — sets the five organizational hazard weights.
- `job_descriptions` — the jobs you can take.
- `startup_ideas` — the things you can build.

Each document is parsed and validated with Zod, including duplicate-ID checks. Applying a dataset clears the stored run. Defaults and the current corpus can be exported.

## Report

- Final state for both tracks, including the rival counterfactual.
- Timeline of suspicion/employment or users/MRR.
- **Sensitivity lab**: fixed-seed sweeps over job filter × posture and startup discovery × idea.
- A recommendation derived from the two best configurations.
- A shareable result summary (system share sheet, or clipboard fallback).
- Export the full run as JSON.

## Project shape

```
src/
  domain/        pure simulation: types, RNG, schemas, metrics, engine,
                 narrative banks, sensitivity sweeps
  components/    UI, action decks, cards, charts, inline SVG scenes
  screens/       Setup, Arena, Report, Data
  state/         localStorage persistence
  lib/           formatting, labels, synthesized sound
  App.tsx        view routing and run lifecycle
  styles.css     the entire visual system
public/
  icons/         PWA and touch icons
  sw.js          app-shell service worker
  manifest.webmanifest
scripts/
  tune.ts        headless policy sweep used to calibrate the corpus
```

React 19 + TypeScript + Vite. Plain CSS, no external fonts, no network assets; illustrations are inline SVG and sound is synthesized with the Web Audio API. The simulation core is deterministic and serializable.

## Reset

Clear `affs.dataset.v1` and `affs.run.v1` from `localStorage` (or use the setup screen's discard action and the data room defaults).

---

Local-first. No backend. No account. 26 sprints, one binary decision.
