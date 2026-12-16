# JOB vs STARTUP 2: EQUITY HARDER

A sarcastic 30-day career simulation. Pick a track, spend your days, watch the metrics judge you.

- **The Job:** get promoted before the promo cycle ends.
- **The Startup:** reach 100 active users before the runway becomes a metaphor.

No coding knowledge required. The code is fake. The dread is real.

## Run it

The game opens directly from `index.html`, but the service worker (offline mode) only works over HTTP.

```bash
python3 -m http.server 4173 --bind 127.0.0.1
```

Then open <http://127.0.0.1:4173/>.

To install it as a PWA, use the browser's **Install app** action (or the in-game Install button when the browser offers a prompt). Offline mode is cached on first load.

## How it works

- One move per turn. Moves cost 1–3 days. You have 30 days.
- **Job metrics:** Impact, Visibility, Process, Reputation. Visibility decays every day.
- **Startup metrics:** Active Users, Audience, Product, Trust. Feedback promises are not conversions.
- Doing only one kind of work backfires. Alternating between shipping, telling people, and processing the consequences is the whole job.
- Plain-English mode is on by default. The **Nerd Translator** explains the jargon; turn explain mode off in Help if you want the full developer experience.

## Files

- `index.html` — app shell, landing screen, desktop, end screen
- `styles.css` — all styling and responsive layout
- `js/data.js` — tracks, metrics, apps, actions, feedback, events
- `js/game.js` — pure game rules and scoring (no DOM)
- `js/app.js` — UI, saves, modals, sound, PWA hooks
- `sw.js` — cache-first service worker (bump `CACHE_NAME` when assets change)
- `manifest.webmanifest` + `icons/` — installable PWA assets

Saves live in `localStorage` under `jvs2.save.v2`, `jvs2.prefs.v2`, and `jvs2.best.v2`.
