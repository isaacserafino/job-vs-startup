import { useCallback, useEffect, useRef, useState } from 'react';
import { Analytics } from '@vercel/analytics/react';
import type { Dataset, RunState, Track } from './domain/types';
import { createRun } from './domain/engine';
import { loadDataset, saveDataset, loadRun, saveRun, clearRun } from './state/persistence';
import { cx, randomSeed } from './lib/format';
import { SetupScreen } from './screens/SetupScreen';
import { ArenaScreen } from './screens/ArenaScreen';
import { ReportScreen, exportRun } from './screens/ReportScreen';
import { DataScreen } from './screens/DataScreen';
import { SoundToggle } from './components/SoundToggle';
import { SoundPrompt } from './components/SoundPrompt';
import { unlockAudio } from './lib/sound';
import { Chip, Icon, type IconName } from './components/ui';

type View = 'setup' | 'arena' | 'report' | 'data';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const NAV: ReadonlyArray<{ key: View; label: string; icon: IconName }> = [
  { key: 'setup', label: 'Start', icon: 'setup' },
  { key: 'arena', label: 'Play', icon: 'arena' },
  { key: 'report', label: 'Report', icon: 'report' },
  { key: 'data', label: 'Data', icon: 'data' },
];

export default function App() {
  const [dataset, setDataset] = useState<Dataset>(() => loadDataset());
  const [run, setRun] = useState<RunState | null>(() => loadRun());
  const [view, setView] = useState<View>('setup');
  const [seed, setSeed] = useState<number>(() => loadRun()?.config.seed ?? randomSeed());
  const [track, setTrack] = useState<Track>(() => loadRun()?.config.playerTrack ?? 'APPLICANT');
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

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
    const unlock = () => unlockAudio();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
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
  const sprintLabel = run ? (run.outcome ? run.lastResolvedSprint : run.sprint) : null;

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
            J<i>/</i>S
          </span>
          <span className="brand-text">
            <strong>Job vs. Startup</strong>
            <span>26 sprints · pick a side</span>
          </span>
        </button>

        <div className="app-hud">
          {run ? (
            <>
              <Chip tone={run.outcome ? (run.outcome.win ? 'good' : 'bad') : 'accent'}>
                {run.outcome ? (run.outcome.win ? 'WON' : 'FAILED') : 'LIVE'}
              </Chip>
              <span className="app-hud-sprint">
                S{String(sprintLabel).padStart(2, '0')}
                <span>/26</span>
              </span>
            </>
          ) : (
            <span className="app-hud-local">LOCAL</span>
          )}
        </div>

        <div className="app-tools">
          <SoundToggle />
          {installPrompt && (
            <button
              type="button"
              className="btn btn-ghost btn-icon app-install"
              onClick={installApp}
              aria-label="Install app"
              title="Install this app"
            >
              <Icon name="download" size={15} />
            </button>
          )}
        </div>
      </header>

      <div className="app-body" ref={bodyRef}>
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
      </div>

      <nav className="app-tabbar" aria-label="Primary">
        {NAV.map((entry) => {
          const disabled =
            (entry.key === 'arena' && !run) || (entry.key === 'report' && !reportAvailable);
          return (
            <button
              key={entry.key}
              type="button"
              className={cx('app-tab', view === entry.key && 'is-active')}
              disabled={disabled}
              onClick={() => setView(entry.key)}
              aria-current={view === entry.key ? 'page' : undefined}
              title={
                entry.key === 'report' && !reportAvailable
                  ? 'The report unlocks when the run concludes.'
                  : entry.key === 'arena' && !run
                    ? 'Start or resume a run first.'
                    : undefined
              }
            >
              <Icon name={entry.icon} size={21} />
              <span>{entry.label}</span>
              {entry.key === 'report' && reportAvailable && <span className="nav-dot" />}
            </button>
          );
        })}
      </nav>
      <Analytics
        beforeSend={(event) => {
          if (localStorage.getItem('analytics_ignore') === 'true') {
            return null;
          }
          return event;
        }} />
    </div>
  );
}
