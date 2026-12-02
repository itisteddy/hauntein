import { useMemo } from 'react';
import { cycleDay, cycleStats, weekdayOf, MIN_LOG_DAYS, type Hunger } from '../domain/cycle';
import { eatenForDay, ghostState, type GhostState, type LocalDate } from '../domain/ghost';
import { toDayLogs } from '../domain/model';
import { addDays } from '../services/clock';
import { BooSays } from './parts/Boo';
import { EmptyState } from './parts/States';
import { STATE_LABEL, WEEKDAYS } from './copy';
import { pointOnRing, ringSegments, RING_RADIUS } from './ring';
import { useApp } from './store';

const RING = ringSegments();

type SegState = GhostState | 'NONE' | 'UPCOMING';

interface Segment {
  date: LocalDate;
  title: string;
  weekday: string;
  state: SegState;
  isToday: boolean;
}

const SEG_LABEL: Record<SegState, string> = {
  ...STATE_LABEL,
  NONE: 'Nothing logged',
  UPCOMING: 'Still to come',
};

const HUNGER: { id: Hunger; label: string }[] = [
  { id: 'less', label: 'Less hungry' },
  { id: 'usual', label: 'Usual' },
  { id: 'more', label: 'More hungry' },
];

export function GhostWeek() {
  const { settings, meals, checkins, today } = useApp();
  const { setCheckin, go } = useApp.getState();
  const logs = useMemo(() => toDayLogs(meals), [meals]);
  if (!settings) return null;
  const target = settings.targetGrams;
  const weekly = settings.cadence === 'weekly' && settings.doseWeekday !== undefined;

  if (target === undefined) {
    return (
      <>
        <h1 className="h1">Ghost Week</h1>
        <BooSays state="LINGERING">Choose a target first, then I can draw your week.</BooSays>
        <EmptyState
          title="No target yet"
          action={
            <button className="btn primary" onClick={() => go('settings')}>
              Choose a target
            </button>
          }
        >
          The week view compares each day with the target you choose.
        </EmptyState>
      </>
    );
  }

  const dose = settings.doseWeekday;
  const start: LocalDate = weekly
    ? addDays(today, -(cycleDay(today, dose!) - 1))
    : addDays(today, -((weekdayOf(today) + 6) % 7)); // calendar week, Monday first

  const segments: Segment[] = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i);
    const hasLog = logs.some((l) => l.day === date);
    const state: SegState =
      date > today ? 'UPCOMING' : hasLog ? ghostState(target, eatenForDay(logs, date)) : 'NONE';
    const weekday = WEEKDAYS[weekdayOf(date)];
    return {
      date,
      weekday,
      state,
      isToday: date === today,
      title: weekly ? `Day ${i + 1} (${weekday})` : weekday,
    };
  });

  const loggedDays = new Set(meals.map((m) => m.localDate)).size;
  const stats = weekly ? cycleStats(logs, checkins, dose!, target) : null;
  const mine = checkins.find((c) => c.localDate === today)?.hunger;
  const todaySeg = segments.find((s) => s.isToday);
  const booState: GhostState =
    todaySeg && todaySeg.state !== 'NONE' && todaySeg.state !== 'UPCOMING'
      ? todaySeg.state
      : 'LINGERING';

  const ringLabel = `${weekly ? 'Dose-cycle' : 'Calendar'} week. ${segments
    .map((s) => `${s.title}: ${SEG_LABEL[s.state]}`)
    .join('. ')}.`;

  return (
    <>
      <h1 className="h1">Ghost Week</h1>
      <BooSays state={booState}>
        {weekly
          ? "Here's your week, counted from your injection weekday. A quick check-in helps me tune my ideas."
          : "Here's your calendar week. A quick check-in helps me tune my ideas."}
      </BooSays>

      {settings.cadence === 'weekly' && dose === undefined && (
        <p className="notice" data-testid="weekday-missing">
          Add the weekday of your weekly injection in Settings to see the dose-cycle ring. Showing
          the calendar week for now.
        </p>
      )}

      <section className="card" aria-labelledby="ring-title" data-testid="week">
        <h2 className="h2" id="ring-title">
          {weekly ? 'Your cycle' : 'This week'}
        </h2>
        <div className="flex justify-center">
          <svg
            role="img"
            aria-label={ringLabel}
            aria-describedby="week-list"
            viewBox="0 0 200 200"
            focusable="false"
            width="220"
            height="220"
            data-testid={weekly ? 'ring' : 'calendar-ring'}
          >
            {segments.map((s, i) => (
              <path
                key={s.date}
                d={RING[i].d}
                className="ring-seg"
                data-testid="ring-segment"
                data-state={s.state}
                data-today={s.isToday}
                data-sweep={RING[i].sweepDeg.toFixed(3)}
              />
            ))}
            {segments.map((s, i) => {
              if (!s.isToday) return null;
              // A small pointer outside the ring, aimed at today's arc.
              const tip = pointOnRing(RING[i].midDeg, RING_RADIUS + 12);
              const l = pointOnRing(RING[i].midDeg - 4, RING_RADIUS + 22);
              const r = pointOnRing(RING[i].midDeg + 4, RING_RADIUS + 22);
              return (
                <polygon
                  key="today"
                  className="ring-today"
                  data-testid="ring-today"
                  points={`${tip.x},${tip.y} ${l.x},${l.y} ${r.x},${r.y}`}
                />
              );
            })}
            <text
              x="100"
              y="96"
              textAnchor="middle"
              fill="var(--color-ink)"
              fontSize="15"
              fontWeight="700"
            >
              {weekly ? `Day ${cycleDay(today, dose!)}` : WEEKDAYS[weekdayOf(today)]}
            </text>
            <text x="100" y="118" textAnchor="middle" fill="var(--color-muted)" fontSize="12">
              {todaySeg ? SEG_LABEL[todaySeg.state] : ''}
            </text>
          </svg>
        </div>
        <ol className="m-0 list-none p-0" id="week-list" data-testid="week-list">
          {segments.map((s) => (
            <li key={s.date} className="flex justify-between gap-2 py-1">
              <span>
                {s.title}
                {s.isToday && <span className="badge ml-2">Today</span>}
              </span>
              <span>{SEG_LABEL[s.state]}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="card" aria-labelledby="checkin-title">
        <form onSubmit={(e) => e.preventDefault()}>
          <h2 className="h2" id="checkin-title">
            Hunger check-in
          </h2>
          <p className="muted mt-0">Optional, one tap. It stays on this device.</p>
          <fieldset>
            <legend className="sr-only">How hungry are you today?</legend>
            <div className="grid grid-cols-3 gap-2">
              {HUNGER.map((h) => (
                <label className="choice" key={h.id}>
                  <input
                    type="radio"
                    name="hunger"
                    checked={mine === h.id}
                    onChange={() => void setCheckin(h.id)}
                  />
                  {h.label}
                </label>
              ))}
            </div>
          </fieldset>
          <p className="muted mb-0" role="status" data-testid="checkin-status">
            {mine
              ? `Today's check-in: ${HUNGER.find((h) => h.id === mine)!.label.toLowerCase()}.`
              : 'No check-in yet today.'}
          </p>
        </form>
      </section>

      {stats && (
        <section className="card" aria-labelledby="pattern-title" data-testid="patterns">
          <h2 className="h2" id="pattern-title">
            Your own patterns
          </h2>
          {loggedDays < MIN_LOG_DAYS ? (
            <p className="mt-0" data-testid="hit-rate-wait">
              Hit rates appear after {MIN_LOG_DAYS} days of logs. You have {loggedDays} so far.
            </p>
          ) : (
            <p className="mt-0">Share of logged days that reached your target, by cycle day.</p>
          )}
          <ul className="m-0 list-none p-0">
            {stats.map((s) => {
              const day = WEEKDAYS[(dose! + s.cycleDay - 1) % 7];
              const checks = `Check-ins: less hungry ${s.lessHungry}, usual ${s.usual}, more hungry ${s.moreHungry}.`;
              return (
                <li key={s.cycleDay} className="py-1" data-testid="cycle-stat">
                  <strong>
                    Day {s.cycleDay} ({day}):
                  </strong>{' '}
                  {s.hitRate === null ? (
                    `${s.loggedDays} logged ${s.loggedDays === 1 ? 'day' : 'days'}.`
                  ) : (
                    <span data-testid="hit-rate">
                      reached on {s.reachedDays} of {s.loggedDays} logged days (
                      {Math.round(s.hitRate * 100)}%).
                    </span>
                  )}{' '}
                  <span className="muted">{checks}</span>
                </li>
              );
            })}
          </ul>
          <p className="muted mb-0">
            These are your own observations, not advice. Talk to your care team about anything to do
            with your medication.
          </p>
        </section>
      )}
    </>
  );
}
