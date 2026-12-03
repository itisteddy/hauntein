import { lazy, Suspense, useMemo, useRef } from 'react';
import { appetiteHint, cycleDay, cycleStats } from '../domain/cycle';
import { eatenForDay, gap as gapOf, ghostState } from '../domain/ghost';
import { display, fogLevel, scale } from '../domain/interval';
import { mealProtein, toDayLogs } from '../domain/model';
import type { AppetiteHint } from '../domain/suggest';
import { suggestFromCurated } from '../data/curated';
import { gapCopy } from '../domain/gapCopy';
import { BooSays } from './parts/Boo';
import { ReactionStrip } from './parts/ReactionStrip';
import { EmptyState } from './parts/States';
import { STATE_LABEL } from './copy';
import { useApp } from './store';

const DemoSamples = lazy(() => import('./parts/DemoSamples'));

const HINT_NOTE: Record<AppetiteHint, string | null> = {
  NORMAL: null,
  SMALL:
    "You've often marked this day of your week as less hungry, so Boo is leaning toward smaller, drinkable ideas.",
  LARGE:
    "You've often marked this day of your week as more hungry, so Boo is making room for a bigger idea.",
};

export function Today() {
  const { settings, meals, checkins, today, demo } = useApp();
  const { startPhoto, startManual, startSample, acceptSuggestion, removeMeal, saveSettings, go } =
    useApp.getState();
  const fileRef = useRef<HTMLInputElement>(null);

  const target = settings?.targetGrams;
  const logs = useMemo(() => toDayLogs(meals), [meals]);
  const eaten = useMemo(() => eatenForDay(logs, today), [logs, today]);
  const todaysMeals = meals.filter((m) => m.localDate === today);

  const hint: AppetiteHint = useMemo(() => {
    if (!settings || target === undefined) return 'NORMAL';
    if (settings.cadence !== 'weekly' || settings.doseWeekday === undefined) return 'NORMAL';
    const stats = cycleStats(logs, checkins, settings.doseWeekday, target);
    return appetiteHint(stats, cycleDay(today, settings.doseWeekday));
  }, [settings, target, logs, checkins, today]);

  if (!settings) return null;

  if (settings.pauseTracking) {
    return (
      <>
        <h1 className="h1">Today</h1>
        <BooSays state="LINGERING">
          Tracking is paused. Nothing is counted until you turn it back on.
        </BooSays>
        <EmptyState
          title="Tracking is paused"
          action={
            <button
              className="btn primary"
              onClick={() => void saveSettings({ pauseTracking: false })}
            >
              Resume tracking
            </button>
          }
        >
          The meter and suggestions are hidden while tracking is paused. Nothing is deleted.
        </EmptyState>
      </>
    );
  }

  const snap = (
    <section className="card" aria-labelledby="log-title">
      <h2 className="h2" id="log-title">
        Log a meal
      </h2>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        data-testid="photo-input"
        aria-label="Meal photo"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void startPhoto(f);
        }}
      />
      <div className="flex flex-wrap gap-2">
        <button className="btn primary" onClick={() => fileRef.current?.click()}>
          Snap a meal
        </button>
        <button className="btn" onClick={startManual}>
          Add by hand
        </button>
      </div>
      {demo && (
        <Suspense fallback={null}>
          <DemoSamples onPick={(id) => void startSample(id)} />
        </Suspense>
      )}
    </section>
  );

  const mealList =
    todaysMeals.length === 0 ? null : (
      <section className="card" aria-labelledby="meals-title">
        <h2 className="h2" id="meals-title">
          Logged today
        </h2>
        <ul className="m-0 list-none p-0">
          {todaysMeals.map((m) => {
            const names = m.items.map((i) => i.label).join(', ');
            return (
              <li key={m.id} className="flex items-center justify-between gap-2 py-1">
                <span>
                  {names || 'Meal'} <span className="muted">· {display(mealProtein(m))}</span>
                </span>
                <button
                  className="btn"
                  aria-label={`Remove meal: ${names || 'Meal'}`}
                  onClick={() => void removeMeal(m.id)}
                >
                  Remove
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    );

  if (target === undefined) {
    return (
      <>
        <h1 className="h1">Today</h1>
        <BooSays state="LINGERING">
          Pick a target in Settings and I'll start counting with you.
        </BooSays>
        <EmptyState
          title="No target yet"
          action={
            <button className="btn primary" onClick={() => go('settings')}>
              Choose a target
            </button>
          }
        >
          {settings.kidneyFlag
            ? "Enter the number from your care team in Settings when you're ready."
            : 'Log meals now if you like. The ghost meter wafts in once you choose a target.'}
        </EmptyState>
        {snap}
        {mealList}
      </>
    );
  }

  const state = ghostState(target, eaten);
  const gap = gapOf(target, eaten);
  const copy = gapCopy(target, eaten);
  const suggestion = state === 'BANISHED' ? null : suggestFromCurated(gap, settings.excluded, hint);
  const fog = fogLevel(eaten);
  const gapFraction = Math.min(1, gap.hi / target);
  const pct = (g: number) => `${Math.min(100, (g / target) * 100)}%`;

  const line =
    state === 'BANISHED'
      ? 'Banished. Even the low estimate reaches your target.'
      : state === 'LINGERING'
        ? 'Getting closer. A small protein snack could finish the job.'
        : todaysMeals.length === 0
          ? 'Quiet in here. Snap a meal, or try one of my ideas below.'
          : "Still haunting. Let's add some protein.";

  return (
    <>
      <h1 className="h1">Today</h1>
      <BooSays state={state} fog={fog} gapFraction={gapFraction}>
        {line}
      </BooSays>
      <ReactionStrip />

      <section
        className="card"
        aria-labelledby="meter-title"
        data-testid="meter"
        data-state={state}
      >
        <h2 className="h2" id="meter-title">
          Ghost meter: <span data-testid="state-label">{STATE_LABEL[state]}</span>
        </h2>
        <div className="meter-wrap" data-state={state} aria-hidden="true">
          <div className="meter">
            <span className="meter-hi" style={{ width: pct(eaten.hi) }} />
            <span className="meter-lo" style={{ width: pct(eaten.lo) }} />
          </div>
          <p className="meter-legend muted">
            <span>
              <i className="k-lo" />
              Low estimate
            </span>
            <span>
              <i className="k-hi" />
              Possible range
            </span>
          </p>
        </div>
        <p className="mb-0" data-testid="eaten">
          Eaten so far: {display(eaten)} of {target} g
        </p>
        {state !== 'BANISHED' && (
          <>
            <p className="m-0 font-bold" data-testid="to-go">
              {copy.headline}
            </p>
            <p className="muted m-0" data-testid="gap-detail">
              {copy.detail}
            </p>
          </>
        )}
      </section>

      {suggestion && (
        <section className="card" aria-labelledby="sugg-title" data-testid="suggestion">
          <h2 className="h2" id="sugg-title">
            A small idea from Boo
          </h2>
          <p className="m-0 font-bold" data-testid="sugg-gap">
            {copy.headline}
          </p>
          <ul className="m-0 list-none p-0">
            {suggestion.foods.map((f) => (
              <li key={f.id}>
                {f.name} · {display(f.portionG)} · {display(scale(f.portionG, f.proteinPer100g))}{' '}
                protein
              </li>
            ))}
          </ul>
          <p className="muted">
            About {display(suggestion.protein)} of protein.{' '}
            {suggestion.partial
              ? "This isn't quite enough by itself, but it gets you closer."
              : 'Even the low estimate covers what is left.'}
          </p>
          {HINT_NOTE[hint] && (
            <p className="notice" data-testid="hint-note">
              {HINT_NOTE[hint]}
            </p>
          )}
          <button className="btn primary" onClick={() => void acceptSuggestion(suggestion.foods)}>
            Add this to today
          </button>
        </section>
      )}

      {todaysMeals.length === 0 && (
        <EmptyState title="No meals logged yet">
          The plate is a blank page and I'm all eyes. Snap a photo, or add a food by hand. Small
          meals count.
        </EmptyState>
      )}
      {snap}
      {mealList}
    </>
  );
}
