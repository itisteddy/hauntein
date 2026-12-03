import { useReducedMotion } from 'motion/react';
import * as m from 'motion/react-m';
import type { GhostState } from '../../domain/ghost';
import { tokens } from '../tokens';
import { STATE_LABEL } from '../copy';
import { fogLook } from '../fog';

interface BooProps {
  state: GhostState;
  /** Interval uncertainty, 0..1 (see `fogLevel`). Drives the fog layer. */
  fog?: number;
  /** Share of the target still to go, 0..1. A bigger gap gives a more solid ghost. */
  gapFraction?: number;
  size?: number;
  /** Replaces the default accessible name. */
  label?: string;
  /** Test id of the wrapper. Only one `boo` per screen; extra ghosts pass their own. */
  testId?: string;
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0));

const SPARKS = [
  { x: '-34%', delay: 0 },
  { x: '30%', delay: 0.15 },
  { x: '-8%', delay: 0.3 },
];

/** Boo, the guiding ghost. Animated unless the system asks for reduced motion. */
export function Boo({
  state,
  fog = 0,
  gapFraction = 1,
  size = 96,
  label,
  testId = 'boo',
}: BooProps) {
  const reduced = useReducedMotion() ?? false;
  const look = fogLook(fog);
  const opacity = state === 'BANISHED' ? 0.5 : 0.55 + 0.45 * clamp01(gapFraction);
  const name = label ?? `Boo the ghost is ${STATE_LABEL[state].toLowerCase()}`;

  const motionProps = reduced
    ? {}
    : state === 'BANISHED'
      ? { animate: { y: [0, -14, 0], scale: [1, 1.08, 1] }, transition: { duration: 1.4 } }
      : {
          animate: { y: [0, -4, 0] },
          transition: { duration: 4, repeat: Infinity, ease: 'easeInOut' as const },
        };

  return (
    <div
      className="boo relative inline-flex flex-col items-center"
      data-testid={testId}
      data-state={state}
      data-motion={reduced ? 'reduced' : 'full'}
      data-fog={clamp01(fog).toFixed(2)}
    >
      <div
        className="boo-fog"
        data-testid={`${testId}-fog`}
        aria-hidden="true"
        style={{ opacity: look.opacity, transform: `scale(${look.scale})` }}
      />
      {state === 'BANISHED' && (
        <span className={reduced ? 'boo-glow static' : 'boo-glow'} aria-hidden="true" />
      )}
      {state === 'BANISHED' &&
        !reduced &&
        SPARKS.map((sp, i) => (
          <span
            key={i}
            className="boo-spark"
            data-testid={`${testId}-spark`}
            aria-hidden="true"
            style={{ left: `calc(50% + ${sp.x})`, animationDelay: `${sp.delay}s` }}
          />
        ))}
      <m.div className="relative" {...motionProps}>
        <svg
          role="img"
          aria-label={name}
          width={size}
          height={(size * 7) / 6}
          viewBox="0 0 120 140"
          style={{ opacity }}
        >
          <path
            d="M20 128V60a40 40 0 0 1 80 0v68l-13-10-14 10-13-10-13 10-14-10z"
            fill={tokens.ink}
            stroke={tokens.accent}
            strokeWidth="3"
          />
          <ellipse cx="46" cy="62" rx="6" ry="8" fill={tokens.base} />
          <ellipse cx="74" cy="62" rx="6" ry="8" fill={tokens.base} />
          {state === 'BANISHED' ? (
            <path
              d="M48 84q12 12 24 0"
              fill="none"
              stroke={tokens.base}
              strokeWidth="4"
              strokeLinecap="round"
            />
          ) : state === 'LINGERING' ? (
            <path
              d="M50 88h20"
              fill="none"
              stroke={tokens.base}
              strokeWidth="4"
              strokeLinecap="round"
            />
          ) : (
            <ellipse cx="60" cy="88" rx="6" ry="8" fill={tokens.base} />
          )}
        </svg>
      </m.div>
      {reduced && state === 'BANISHED' && (
        <span className="badge" data-testid={`${testId}-badge`} aria-hidden="true">
          Banished
        </span>
      )}
    </div>
  );
}

/** Boo plus one line saying what to do next. Every primary screen has one. */
export function BooSays({
  state,
  fog,
  gapFraction,
  children,
}: {
  state: GhostState;
  fog?: number;
  gapFraction?: number;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3" data-testid="boo-says">
      <Boo state={state} fog={fog} gapFraction={gapFraction} size={72} />
      <p className="m-0 flex-1">{children}</p>
    </div>
  );
}
