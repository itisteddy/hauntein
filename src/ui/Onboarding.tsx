import { useState } from 'react';
import type { Weekday } from '../domain/cycle';
import type { Cadence, Settings } from '../domain/model';
import type { FoodTag } from '../domain/suggest';
import { BooSays } from './parts/Boo';
import { CadenceFields, ExclusionFields, TargetForm, WeekdayField } from './parts/Fields';
import { DISCLAIMER } from './copy';
import { useApp } from './store';

type Step = 'disclaimer' | 'cadence' | 'weekday' | 'target' | 'exclusions';

const BOO_LINE: Record<Step, string> = {
  disclaimer: "Hi, I'm Boo. I'll help you see how far you are from a protein goal you choose.",
  cadence: 'This only shapes the weekly view. You can skip it.',
  weekday: 'Just the weekday, nothing else. You can skip it.',
  target: "Pick a number that works for you. I won't pick one for you.",
  exclusions: 'Tell me what to leave out of suggestions. You can skip this too.',
};

/** First-launch flow. The disclaimer must be acknowledged; every other step can be skipped. */
export function Onboarding() {
  const completeOnboarding = useApp((s) => s.completeOnboarding);
  const [step, setStep] = useState<Step>('disclaimer');
  const [draft, setDraft] = useState<Partial<Settings>>({
    cadence: 'undisclosed',
    kidneyFlag: false,
    excluded: [],
  });
  const [cadence, setCadence] = useState<Cadence | null>(null);
  const patch = (p: Partial<Settings>) => setDraft((d) => ({ ...d, ...p }));

  const finish = (excluded: FoodTag[]) =>
    completeOnboarding({
      id: 'singleton',
      acknowledgedDisclaimerAt: new Date().toISOString(),
      cadence: draft.cadence ?? 'undisclosed',
      doseWeekday: draft.cadence === 'weekly' ? draft.doseWeekday : undefined,
      target: draft.target,
      targetGrams: draft.targetGrams,
      kidneyFlag: draft.kidneyFlag ?? false,
      weightKg: draft.weightKg,
      excluded,
      pauseTracking: false,
      demo: false,
    });

  return (
    <main className="screen" aria-labelledby="onb-title">
      <h1 className="h1" id="onb-title">
        {step === 'disclaimer' ? 'Welcome to Hauntein' : 'Set up Hauntein'}
      </h1>
      <BooSays state="LINGERING">{BOO_LINE[step]}</BooSays>

      {step === 'disclaimer' && (
        <section className="card" aria-labelledby="disc-title">
          <h2 className="h2" id="disc-title">
            Before we start
          </h2>
          <p data-testid="disclaimer">{DISCLAIMER}</p>
          <div className="flex flex-col gap-2">
            <button type="button" className="btn primary block" onClick={() => setStep('cadence')}>
              I understand
            </button>
            <button
              type="button"
              className="btn block"
              onClick={() => globalThis.location.assign('?demo=1')}
            >
              Try demo
            </button>
          </div>
        </section>
      )}

      {step === 'cadence' && (
        <section className="card">
          <CadenceFields value={cadence} onChange={setCadence} />
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                patch({ cadence: cadence ?? 'undisclosed' });
                setStep(cadence === 'weekly' ? 'weekday' : 'target');
              }}
            >
              Continue
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                patch({ cadence: 'undisclosed' });
                setStep('target');
              }}
            >
              Skip for now
            </button>
          </div>
        </section>
      )}

      {step === 'weekday' && (
        <section className="card">
          <WeekdayField
            value={draft.doseWeekday}
            onChange={(d: Weekday | undefined) => patch({ doseWeekday: d })}
          />
          <div className="mt-4 flex gap-2">
            <button type="button" className="btn primary" onClick={() => setStep('target')}>
              Continue
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                patch({ doseWeekday: undefined });
                setStep('target');
              }}
            >
              Skip for now
            </button>
          </div>
        </section>
      )}

      {step === 'target' && (
        <section className="card">
          <TargetForm
            submitLabel="Continue"
            initial={{
              target: draft.target,
              kidneyFlag: draft.kidneyFlag,
              weightKg: draft.weightKg,
            }}
            onSubmit={(v) => {
              patch({
                target: v.target,
                targetGrams: v.grams,
                kidneyFlag: v.kidneyFlag,
                weightKg: v.weightKg,
              });
              setStep('exclusions');
            }}
            onSkip={(v) => {
              patch({
                target: undefined,
                targetGrams: undefined,
                kidneyFlag: v.kidneyFlag,
                weightKg: v.weightKg,
              });
              setStep('exclusions');
            }}
          />
        </section>
      )}

      {step === 'exclusions' && (
        <section className="card">
          <ExclusionFields
            value={draft.excluded ?? []}
            onChange={(excluded) => patch({ excluded })}
          />
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              className="btn primary"
              onClick={() => void finish(draft.excluded ?? [])}
            >
              Finish setup
            </button>
            <button type="button" className="btn" onClick={() => void finish([])}>
              Skip for now
            </button>
          </div>
        </section>
      )}
    </main>
  );
}
