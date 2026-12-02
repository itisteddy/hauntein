import { useEffect } from 'react';
import { PRIVATE_MODE_BANNER } from '../services/db';
import { About } from './About';
import { GhostWeek } from './GhostWeek';
import { Onboarding } from './Onboarding';
import { Review } from './Review';
import { Settings } from './Settings';
import { Today } from './Today';
import { Boo } from './parts/Boo';
import { useApp, type Screen } from './store';

const TABS: { id: Screen; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'Ghost Week' },
  { id: 'settings', label: 'Settings' },
];

export function App() {
  const { ready, settings, demo, memoryFallback, screen } = useApp();
  const go = useApp((s) => s.go);

  useEffect(() => {
    void useApp.getState().init();
  }, []);

  if (!ready) {
    return (
      <main className="screen" aria-busy="true">
        <div role="status" className="flex items-center gap-3">
          <Boo state="LINGERING" size={64} label="Boo the ghost" />
          <p>Boo is waking up…</p>
        </div>
      </main>
    );
  }
  if (!settings) return <Onboarding />;

  const current =
    screen === 'about' || screen === 'review'
      ? screen === 'about'
        ? 'settings'
        : 'today'
      : screen;

  return (
    <>
      <main className="screen">
        <div className="flex items-center justify-between gap-2">
          <span className="muted font-bold">Hauntein</span>
          {demo && (
            <span className="badge" data-testid="demo-badge">
              Demo
            </span>
          )}
        </div>
        {memoryFallback && (
          <p className="notice" role="status" data-testid="memory-banner">
            {PRIVATE_MODE_BANNER}
          </p>
        )}
        {screen === 'today' && <Today />}
        {screen === 'week' && <GhostWeek />}
        {screen === 'settings' && <Settings />}
        {screen === 'about' && <About />}
        {screen === 'review' && <Review />}
      </main>
      <nav className="tabbar" aria-label="Main">
        <ul>
          {TABS.map((t) => (
            <li key={t.id}>
              <button aria-current={current === t.id ? 'page' : undefined} onClick={() => go(t.id)}>
                {t.label}
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
