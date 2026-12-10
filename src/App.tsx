import { useCallback, useEffect, useState } from 'react';
import { Analytics } from '@vercel/analytics/react';
import type { Dataset, RunState, Track } from './domain/types';
import { createRun } from './domain/engine';
import { loadDataset, saveDataset, loadRun, saveRun, clearRun } from './state/persistence';
import { randomSeed, seedLabel } from './lib/format';
import { SetupScreen } from './screens/SetupScreen';
import { ArenaScreen } from './screens/ArenaScreen';
import { ReportScreen, exportRun } from './screens/ReportScreen';
import { DataScreen } from './screens/DataScreen';
import { SoundToggle } from './components/SoundToggle';
import { SoundPrompt } from './components/SoundPrompt';
import { Chip, Icon } from './components/ui';

type View = 'setup' | 'arena' | 'report' | 'data';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const NAV: Array<{ key: View; label: string }> = [
  { key: 'setup', label: 'Setup' },
  { key: 'arena', label: 'Arena' },
  { key: 'report', label: 'Report' },
  { key: 'data', label: 'Data' },
];

export default function App() {
  const [dataset, setDataset] = useState<Dataset>(() => loadDataset());
  const [run, setRun] = useState<RunState | null>(() => loadRun());
  const [view, setView] = useState<View>('setup');
  const [seed, setSeed] = useState<number>(() => loadRun()?.config.seed ?? randomSeed());
  const [track, setTrack] = useState<Track>(() => loadRun()?.config.playerTrack ?? 'APPLICANT');
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstallPrompt(null);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  useEffect(() => {
    saveRun(run);
  }, [run]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);

  const updateRun = useCallback((next: RunState) => {
    setRun(next);
    saveRun(next);
  }, []);

  function startRun() {
    const created = createRun({ seed, playerTrack: track }, dataset);
    updateRun(created);
    setView('arena');
  }

  function newRun() {
    setRun(null);
    clearRun();
    setSeed(randomSeed());
    setView('setup');
  }

  function applyDataset(next: Dataset) {
    saveDataset(next);
    setDataset(next);
    setRun(null);
    clearRun();
    setView('setup');
  }

  function openData() {
    setView('data');
  }

  async function installApp() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') setInstallPrompt(null);
  }

  const runActive = run !== null;
  const reportAvailable = Boolean(run?.outcome);

  return (
    <div className="app-root">
      <header className="app-bar">
        <button
          type="button"
          className="brand"
          onClick={() => setView(run ? 'arena' : 'setup')}
          title="Home"
        >
          <span className="brand-mark">
            A<i>/</i>F
          </span>
          <span className="brand-text">
            <strong>Asymmetric Fit</strong>
            <span>&amp; Friction Simulator</span>
          </span>
        </button>

        <nav className="app-nav" aria-label="Primary">
          {NAV.map((entry) => {
            const disabled =
              (entry.key === 'arena' && !run) || (entry.key === 'report' && !reportAvailable);
            return (
              <button
                key={entry.key}
                type="button"
                className={`app-nav-link${view === entry.key ? ' is-active' : ''}`}
                disabled={disabled}
                onClick={() => setView(entry.key)}
                title={
                  entry.key === 'report' && !reportAvailable
                    ? 'The report unlocks when the run concludes.'
                    : entry.key === 'arena' && !run
                      ? 'Start or resume a run first.'
                      : undefined
                }
              >
                {entry.label}
                {entry.key === 'report' && reportAvailable && <span className="nav-dot" />}
              </button>
            );
          })}
        </nav>

        <div className="app-meta">
          <SoundToggle />
          {installPrompt && (
            <button type="button" className="btn btn-ghost btn-small app-install" onClick={installApp} title="Install this app">
              <Icon name="download" size={14} />
              <span className="app-install-label">Install</span>
            </button>
          )}
          {run ? (
            <>
              <Chip tone={run.outcome ? (run.outcome.win ? 'good' : 'bad') : 'accent'}>
                {run.outcome ? (run.outcome.win ? 'WON' : 'FAILED') : 'LIVE'}
              </Chip>
              <span className="app-meta-line">
                <span className="mono-label">SEED</span> {seedLabel(run.config.seed)}
              </span>
              <span className="app-meta-line">
                <span className="mono-label">SPRINT</span> {run.outcome ? run.lastResolvedSprint : run.sprint}/{26}
              </span>
            </>
          ) : (
            <span className="app-meta-line">
              <span className="mono-label">LOCAL</span> no run in storage
            </span>
          )}
        </div>
      </header>

      <SoundPrompt />

      {view === 'setup' && (
        <SetupScreen
          dataset={dataset}
          seed={seed}
          track={track}
          existingRun={run}
          onSeedChange={setSeed}
          onTrackChange={setTrack}
          onStart={startRun}
          onOpenData={openData}
          onResume={() => setView('arena')}
          onDiscard={() => {
            newRun();
          }}
        />
      )}

      {view === 'arena' && run && (
        <ArenaScreen
          dataset={dataset}
          run={run}
          onRunChange={updateRun}
          onOpenReport={() => setView('report')}
          onNewRun={newRun}
          onOpenData={openData}
        />
      )}

      {view === 'report' && run && (
        <ReportScreen
          dataset={dataset}
          run={run}
          onBackToArena={() => setView('arena')}
          onNewRun={newRun}
          onOpenData={openData}
          onExportRun={() => exportRun(dataset, run)}
        />
      )}

      {view === 'data' && (
        <DataScreen
          dataset={dataset}
          onApply={applyDataset}
          onBack={() => setView(run ? 'arena' : 'setup')}
          runActive={runActive}
        />
      )}

      {view === 'arena' && !run && (
        <main className="screen">
          <div className="panel">
            <h2>No run loaded</h2>
            <p className="field-note">Start from setup; the arena only exists while a run does.</p>
            <button type="button" className="btn btn-primary" onClick={() => setView('setup')}>
              Go to setup
            </button>
          </div>
        </main>
      )}

      <footer className="app-footer">
        <span>Local-first · no backend · no telemetry</span>
        <span className="mono-label">DETERMINISTIC SEEDED REPLAY · 26 SPRINTS</span>
      </footer>
      <Analytics />
    </div>
  );
}
