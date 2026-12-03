import { useEffect, useMemo, useState } from 'react';
import {
  cycleDay,
  cycleStats,
  weekdayOf,
  weekSummary,
  weekTrail,
  MIN_LOG_DAYS,
  WEEK_BANISHED_MIN_DAYS,
  type Hunger,
  type TrailDay,
  type TrailDayStatus,
  type WeekSummary as WeekSummaryData,
} from '../domain/cycle';
import { gapCopy } from '../domain/gapCopy';
import { eatenForDay, ghostState, type GhostState, type LocalDate } from '../domain/ghost';
import { toDayLogs } from '../domain/model';
import { addDays } from '../services/clock';
import { Boo, BooSays } from './parts/Boo';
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

const TRAIL_LABEL: Record<TrailDayStatus, string> = {
  BANISHED: 'Banished',
  LINGERING: 'Lingering',
  HAUNTING: 'Haunting',
  NOT_LOGGED: 'Not logged',
  AHEAD: 'Ahead',
};

/** One distinct shape per state, so the trail never relies on colour alone. */
function TrailIcon({ status }: { status: TrailDayStatus }) {
  return (
    <svg
      className="trail-icon"
      data-status={status}
      viewBox="0 0 24 24"
      width="24"
      height="24"
      aria-hidden="true"
      focusable="false"
    >
      {status === 'BANISHED' && (
        <>
          <circle cx="12" cy="12" r="9" fill="none" strokeWidth="3" />
          <path d="M8 12.5l3 3 5-6" fill="none" strokeWidth="2.5" strokeLinecap="round" />
        </>
      )}
      {status === 'LINGERING' && (
        <>
          <circle cx="12" cy="12" r="9" fill="none" strokeWidth="2" />
          <path d="M3 12h18a9 9 0 0 1-18 0z" className="fill" stroke="none" />
        </>
      )}
      {status === 'HAUNTING' && <circle cx="12" cy="12" r="9" className="fill" strokeWidth="2" />}
      {status === 'NOT_LOGGED' && (
        <circle cx="12" cy="12" r="9" fill="none" strokeWidth="2" strokeDasharray="3 3" />
      )}
      {status === 'AHEAD' && <circle cx="12" cy="12" r="2.5" className="fill" stroke="none" />}
    </svg>
  );
}

const grams = (n: number) => `${Math.round(n)}`;

function dayDetail(day: TrailDay, target: number): string {
  if (day.status === 'AHEAD') return 'Still to come.';
  if (day.status === 'NOT_LOGGED') return 'No meals logged this day.';
  const range =
    Math.round(day.eaten.lo) === Math.round(day.eaten.hi)
      ? `${grams(day.eaten.lo)} g`
      : `${grams(day.eaten.lo)}–${grams(day.eaten.hi)} g`;
  const copy = gapCopy(target, day.eaten);
  return `Logged ${range}. ${copy.headline}. ${copy.detail}`;
}

function HauntingTrail({
  trail,
  weekly,
  target,
}: {
  trail: TrailDay[];
  weekly: boolean;
  target: number;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const selected = trail.find((d) => d.date === open);
  return (
    <>
      <ol className="trail" data-testid="trail" aria-label="Haunting trail, seven days">
        {trail.map((d) => {
          const name = WEEKDAYS[d.weekday];
          const isOpen = open === d.date;
          return (
            <li key={d.date} data-testid="trail-day" data-status={d.status}>
              <button
                type="button"
                className="trail-row"
                aria-expanded={isOpen}
                aria-controls="trail-detail"
                onClick={() => setOpen(isOpen ? null : d.date)}
              >
                <TrailIcon status={d.status} />
                <span className="trail-day">
                  {weekly ? `Day ${d.index}, ${name}` : name}
                  {d.isToday && <span className="badge ml-2">Today</span>}
                  <span className="sr-only">: </span>
                </span>
                <span className="trail-label" data-testid="trail-label">
                  {TRAIL_LABEL[d.status]}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <p
        id="trail-detail"
        className="muted mb-0 mt-2"
        data-testid="trail-detail"
        hidden={!selected}
      >
        {selected ? `${WEEKDAYS[selected.weekday]}: ${dayDetail(selected, target)}` : ''}
      </p>
    </>
  );
}

function WeekSummaryCard({ summary }: { summary: WeekSummaryData }) {
  const { loggedDays, banishedDays, weekBanished } = summary;
  const { go } = useApp.getState();
  // The live region is mounted first; its text is set only when the week first becomes banished.
  const [announce, setAnnounce] = useState('');
  useEffect(() => {
    const text = weekBanished
      ? `Week banished: every logged day cleared the target at the low estimate (${loggedDays} logged days).`
      : '';
    // Set after the empty region has been mounted, so assistive tech announces the change.
    const t = setTimeout(() => setAnnounce(text), 50);
    return () => clearTimeout(t);
  }, [weekBanished, loggedDays]);
  const days = (n: number) => `${n} logged ${n === 1 ? 'day' : 'days'}`;
  return (
    <section
      className="card"
      aria-labelledby="week-summary-title"
      data-testid="week-summary"
      data-week-banished={weekBanished}
    >
      <p className="sr-only" role="status" data-testid="week-summary-status">
        {announce}
      </p>
      {weekBanished ? (
        <div className="flex items-center gap-3">
          <Boo
            state="BANISHED"
            size={72}
            testId="week-boo"
            label="Boo the ghost, banished for the week"
          />
          <div className="flex-1">
            <h2 className="h2 mt-0" id="week-summary-title">
              Week banished
            </h2>
            <p className="m-0" data-testid="week-summary-text">
              Every logged day cleared the target at the low estimate. {days(loggedDays)}.
            </p>
          </div>
        </div>
      ) : (
        <>
          <h2 className="h2 mt-0" id="week-summary-title">
            This week so far
          </h2>
          {loggedDays === 0 ? (
            <>
              <p className="mt-0" data-testid="week-summary-text">
                No meals logged this week yet. Boo is bored and hovering by the door.
              </p>
              <button className="btn primary" onClick={() => go('today')}>
                Log a meal
              </button>
            </>
          ) : (
            <p className="m-0" data-testid="week-summary-text">
              {banishedDays} of {days(loggedDays)} Banished at the low estimate.
              {banishedDays === loggedDays &&
                ` A week is banished after ${WEEK_BANISHED_MIN_DAYS} logged days that all clear the target.`}
            </p>
          )}
        </>
      )}
    </section>
  );
}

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
          Once there's a target, each day gets its own haunting trail.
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
  const trail = weekTrail(logs, today, weekly ? dose! : null, target);
  const summary = weekSummary(trail);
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

      <WeekSummaryCard summary={summary} />

      <section className="card" aria-labelledby="trail-title" data-testid="trail-card">
        <h2 className="h2" id="trail-title">
          Haunting trail
        </h2>
        <p className="muted mt-0">
          Each day uses the low end of its estimate. Select a day for its range.
        </p>
        <HauntingTrail trail={trail} weekly={weekly} target={target} />
      </section>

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
