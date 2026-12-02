import { lazy, Suspense, useEffect, useState } from 'react';
import { PRIVATE_MODE_BANNER } from '../services/db';
import { DEMO_DISCLAIMER } from './copy';
import { Onboarding } from './Onboarding';
import { Today } from './Today';
import { Boo } from './parts/Boo';
import { useApp, type Screen } from './store';

// Screens that are not the first paint load on demand.
const About = lazy(() => import('./About').then((m) => ({ default: m.About })));
const GhostWeek = lazy(() => import('./GhostWeek').then((m) => ({ default: m.GhostWeek })));
const Review = lazy(() => import('./Review').then((m) => ({ default: m.Review })));
const Settings = lazy(() => import('./Settings').then((m) => ({ default: m.Settings })));

const DEMO_NOTICE_KEY = 'hauntein-demo-notice-dismissed';

function noticeWasDismissed(): boolean {
  try {
    return sessionStorage.getItem(DEMO_NOTICE_KEY) === '1';
  } catch {
    return false;
  }
}

const TABS: { id: Screen; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'Ghost Week' },
  { id: 'settings', label: 'Settings' },
];

export function App() {
  const { ready, settings, demo, memoryFallback, screen } = useApp();
  const go = useApp((s) => s.go);

  const [noticeDismissed, setNoticeDismissed] = useState(noticeWasDismissed);
  const dismissNotice = () => {
    setNoticeDismissed(true);
    try {
      sessionStorage.setItem(DEMO_NOTICE_KEY, '1');
    } catch {
      // Storage can be blocked; the banner then returns on reload, which is harmless.
    }
  };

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
        {demo && !noticeDismissed && (
          <div className="notice flex items-start gap-3" data-testid="demo-disclaimer">
            <p className="m-0">{DEMO_DISCLAIMER}</p>
            <button className="btn" aria-label="Dismiss demo disclaimer" onClick={dismissNotice}>
              Dismiss
            </button>
          </div>
        )}
        {memoryFallback && (
          <p className="notice" role="status" data-testid="memory-banner">
            {PRIVATE_MODE_BANNER}
          </p>
        )}
        {screen === 'today' && <Today />}
        <Suspense
          fallback={
            <p className="muted" role="status">
              Boo is fetching this page…
            </p>
          }
        >
          {screen === 'week' && <GhostWeek />}
          {screen === 'settings' && <Settings />}
          {screen === 'about' && <About />}
          {screen === 'review' && <Review />}
        </Suspense>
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
