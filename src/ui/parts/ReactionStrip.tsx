import { useEffect } from 'react';
import { useReducedMotion } from 'motion/react';
import * as m from 'motion/react-m';
import { reactionLine } from '../../domain/reaction';
import { displayLow } from '../../domain/interval';
import { STATE_LABEL, REACTION_HEADLINE, REACTION_REMINDER } from '../copy';
import { useApp } from '../store';
import { Boo } from './Boo';

/** Time before the reaction quiets itself. The meal stays in "Logged today". */
export const REACTION_QUIET_MS = 8000;

/**
 * Boo's reaction to the meal just logged. The `role="status"` region is always mounted, so a screen
 * reader announces the text when it changes. The visible card carries the same words.
 */
export function ReactionStrip() {
  const reaction = useApp((s) => s.lastReaction);
  const dismiss = useApp((s) => s.dismissReaction);
  const reduced = useReducedMotion() ?? false;

  const seq = reaction?.seq;
  useEffect(() => {
    if (seq === undefined) return;
    const t = setTimeout(dismiss, REACTION_QUIET_MS);
    return () => clearTimeout(t);
  }, [seq, dismiss]);

  const e = reaction?.effect;
  const headline = e ? REACTION_HEADLINE[e.kind] : '';
  const line = e ? reactionLine(e) : '';
  const reminder =
    e && reaction
      ? e.kind === 'BANISHED_BY_MEAL'
        ? `The low estimate is now ${displayLow(reaction.lowAfter)} g, past your ${reaction.target} g target.`
        : REACTION_REMINDER
      : '';
  const changeText = e
    ? e.stateBefore === e.stateAfter
      ? `Still ${STATE_LABEL[e.stateAfter]}`
      : `${STATE_LABEL[e.stateBefore]} → ${STATE_LABEL[e.stateAfter]}`
    : '';
  const share = e?.share ?? 0;
  const calm = e?.kind === 'CALM';
  // Bigger share closed: a larger recoil and a fainter ghost.
  const recoil = e && !calm ? share : 0;
  const pose = e ? `${e.kind.toLowerCase()}` : 'none';
  const staticStyle = reduced
    ? {
        transform: `translateX(${(-8 * recoil).toFixed(1)}px) scale(${(1 - 0.2 * recoil).toFixed(3)})`,
      }
    : undefined;

  return (
    <div data-testid="reaction-region">
      <div role="status" className="sr-only" data-testid="reaction-status">
        {e ? `${changeText}. ${headline} ${line} ${reminder}` : ''}
      </div>
      {e && reaction && (
        <section
          className="card reaction"
          data-testid="reaction"
          data-kind={e.kind}
          data-pose={pose}
          data-motion={reduced ? 'reduced' : 'full'}
          data-state={e.stateAfter}
          aria-label="Boo's reaction to your last meal"
        >
          <div className="flex items-start gap-3">
            <m.div
              key={reaction.seq}
              className="shrink-0"
              style={staticStyle}
              animate={
                reduced || calm
                  ? undefined
                  : {
                      x: [0, -14 * recoil, 0],
                      scale: [1, 1 - 0.25 * recoil, 1],
                      opacity: [1, 1 - 0.3 * recoil, 1],
                    }
              }
              transition={{ duration: 0.9, ease: 'easeOut' }}
            >
              <Boo
                state={e.stateAfter}
                fog={e.stateAfter === 'BANISHED' ? 0 : 0.6 * recoil}
                gapFraction={Math.max(0.1, 1 - share)}
                size={56}
                testId="reaction-boo"
                label={`Boo the ghost, ${STATE_LABEL[e.stateAfter].toLowerCase()} after this meal`}
              />
            </m.div>
            <div className="min-w-0 flex-1" aria-hidden="true">
              <p className="m-0 font-bold" data-testid="reaction-change">
                {changeText}
              </p>
              <p className="m-0" data-testid="reaction-headline">
                {headline}
              </p>
              <p className="m-0" data-testid="reaction-line">
                {line}
              </p>
              <p className="muted m-0" data-testid="reaction-note">
                {reminder}
              </p>
            </div>
          </div>
          <div className="mt-2 flex justify-end">
            <button
              className="btn"
              style={{ minHeight: 44, minWidth: 44 }}
              onClick={dismiss}
              aria-label="Dismiss Boo's reaction"
            >
              Dismiss
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
