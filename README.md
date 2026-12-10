# Applicant vs. Founder

**Asymmetric Fit & Friction Simulator** — a local-first, seed-deterministic, 26-sprint instrument for one binary decision: take the job, or build the thing.

The premise is satirical and the numbers are not. Technical execution is treated as solved. Everything that remains — reading the room, surviving a reorg, finding a market that already wants the product — is the simulation.

## Quick start

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

The interface is built mobile-first: it runs full-bleed on a phone, and the same single-column game frame is centered on a desktop so the layout never becomes a desktop dashboard squeezed onto a phone.

There is no backend, no account, and no telemetry. Datasets and the active run live in `localStorage`; nothing leaves the browser.

### Install and offline

The production build is a Progressive Web App: it ships a manifest, local icons, and an app-shell service worker. Use the browser's install action (or the **Install** button when the browser offers it) to add it to a home screen or desktop. After the first production visit, the shell and hashed assets are cached locally for offline use.

Sound is **off by default**. A dismissible prompt suggests turning it on; use the speaker button in the header to enable or mute subtle synthesized interface cues. The preference stays local.

```bash
npm run build      # typecheck + production build into dist/
npm run preview    # serve the production build
npm run typecheck  # TypeScript only
npm run simtest    # headless balance sweep (120 seeds per policy)
```

## How a run works

1. Pick a track and a numeric seed.
2. Resolve 26 two-week sprints, choosing a policy each time.
3. A deterministic rival plays the opposite track in parallel as a counterfactual. You cannot control it, only outlive it.
4. When the run concludes, open the diagnostic report for a timeline, sensitivity lab, and dataset-level recommendation.

Every random draw comes from named RNG streams keyed by the seed, so the same seed, dataset, and decisions always reproduce the same run. Change a decision and the divergence is policy, not luck.

### Applicant track

You will get hired. That is not the hard part.

- **Filter rigor** narrows the eligible pool and lowers pipeline probability, but removes dirty and bureaucratic roles before they enter the room.
- **Workplace posture**: literal execution versus political containment.
- **Clarification posture**: passive inference versus active questioning, which is read as a challenge.
- **Sprint focus** applies after you accept an offer: `Ship`, `Manage up`, `Lay low`, or `Document`. Focus changes incident probability, hazard mix, delivery drift, and how much suspicion a hazard produces. The JD filter goes dormant while employed; it only shapes the next search.
- Stages run `Clean onboarding → Subtle social friction → Managerial intervention → Bureaucratic containment → Termination`.
- Suspicion thresholds are 22 / 46 / 72 / 100. Escalation is capped at one stage per sprint; Stage 3 starts a four-sprint PIP clock.
- **Win condition at sprint 26**: still employed at Stage 0 or 1, with at least 20 employed sprints accumulated. Resigning resets the stage but burns time.

### Founder track

You will ship the product. That is not the hard part.

- Choose one startup idea from the dataset. Each idea has a channel fit, problem clarity, monetization, and a fixed market-luck multiplier for the seed.
- Build to at least 50%, then launch explicitly. Launch timing is a decision, not a checkpoint.
- After launch, split each sprint between **core quality**, **onboarding**, **passive discovery**, and **outreach**:
  - Core and onboarding are maintenance assets. Starve them and churn rises.
  - Passive discovery compounds as a stock and is the only channel that does not require persuasion.
  - Outreach produces warm words and inflated hype, not retained users.
  - The one-time co-founder offer is a trap. It always fails.
- **Win condition before sprint 26**: more than 100 active users and more than $1,000 MRR.

### What is deliberately out of scope

Per the original brief: no burn, runway, fundraising, or unit-economics modeling; no cards, gacha, or loot; no soft-skill upgrades; no career pivots. The game is about structural fit and friction, not financial planning.

## Data room

The **Data** screen edits the three JSON corpora:

- `work_history` — calibrates the five organizational hazard weights.
- `job_descriptions` — the applicant decision surface.
- `startup_ideas` — the founder decision surface.

Each document is parsed and validated with Zod, including duplicate-ID checks. The calibration preview updates before you apply. Applying a dataset clears the stored run, because a replay that references a corpus that no longer exists would be a lie. Defaults and the current corpus can be exported.

## Diagnostic report

- Final state for both tracks, including the rival's counterfactual.
- Timeline of suspicion/employment or users/MRR, launch markers, and victory thresholds.
- **Sensitivity lab**: fixed-seed sweeps over applicant filter rigor × posture (holding sprint focus at Ship) and founder discovery allocation × idea.
- A recommendation derived from the two best configurations, with win rates, average stage/users, and 95% intervals.
- Export the full run as JSON.

The report is descriptive, not prescriptive: it shows the shape of this dataset's fiction.

## Project shape

```
src/
  domain/        pure simulation: types, RNG, schemas, metrics, engine,
                 narrative banks, sensitivity sweeps
  components/    shared UI, cards, feed, charts, heatmap, SVG schematics
  screens/       Setup, Arena, Report, Data
  state/         localStorage persistence
  lib/           formatting helpers and synthesized sound
  App.tsx        view routing and run lifecycle
  styles.css     the entire visual system
public/
  icons/         PWA and touch icons
  sw.js          app-shell service worker
  manifest.webmanifest
scripts/
  tune.ts        headless policy sweep used to calibrate the corpus
```

React 19 + TypeScript + Vite. Plain CSS, no external fonts, and no network assets; illustrations are inline SVG and sound is synthesized with the Web Audio API. The simulation core is deterministic and serializable, so it can be batch-run headlessly without the UI.

## Reset

To start from a clean slate, clear `affs.dataset.v1` and `affs.run.v1` from `localStorage` (or use the setup screen's discard action and the data room's defaults).

---

Local-first. No backend. No telemetry. 26 sprints, one social interface.
