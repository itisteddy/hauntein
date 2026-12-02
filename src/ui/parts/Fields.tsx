import { useState } from 'react';
import type { Cadence } from '../../domain/model';
import type { Weekday } from '../../domain/cycle';
import type { FoodTag } from '../../domain/suggest';
import {
  resolveTarget,
  ABSOLUTE_MAX_G,
  ABSOLUTE_MIN_G,
  PERKG_MAX,
  PERKG_MIN,
  type TargetInput,
} from '../../domain/target';
import { CADENCE_LABEL, TAG_LABEL, WEEKDAYS } from '../copy';

export function CadenceFields({
  value,
  onChange,
}: {
  value: Cadence | null;
  onChange(c: Cadence): void;
}) {
  return (
    <fieldset>
      <legend>How often is your medication taken?</legend>
      {(['weekly', 'daily', 'undisclosed'] as const).map((c) => (
        <label className="choice" key={c}>
          <input type="radio" name="cadence" checked={value === c} onChange={() => onChange(c)} />
          {CADENCE_LABEL[c]}
        </label>
      ))}
    </fieldset>
  );
}

export function WeekdayField({
  value,
  onChange,
}: {
  value: Weekday | undefined;
  onChange(d: Weekday | undefined): void;
}) {
  return (
    <div>
      <label className="label" htmlFor="dose-weekday">
        Weekday of your weekly injection
      </label>
      <select
        id="dose-weekday"
        className="field"
        value={value === undefined ? '' : String(value)}
        onChange={(e) =>
          onChange(e.target.value === '' ? undefined : (Number(e.target.value) as Weekday))
        }
      >
        <option value="">Choose a weekday</option>
        {WEEKDAYS.map((d, i) => (
          <option key={d} value={i}>
            {d}
          </option>
        ))}
      </select>
      <p className="muted">Hauntein stores only the weekday, never an amount or a time.</p>
    </div>
  );
}

export function ExclusionFields({
  value,
  onChange,
}: {
  value: FoodTag[];
  onChange(next: FoodTag[]): void;
}) {
  return (
    <fieldset>
      <legend>Foods to leave out of suggestions</legend>
      {(Object.keys(TAG_LABEL) as FoodTag[]).map((t) => (
        <label className="choice" key={t}>
          <input
            type="checkbox"
            checked={value.includes(t)}
            onChange={(e) =>
              onChange(e.target.checked ? [...value, t] : value.filter((x) => x !== t))
            }
          />
          {TAG_LABEL[t]}
        </label>
      ))}
    </fieldset>
  );
}

type Choice = '80' | '100' | '120' | 'custom' | 'perkg';

export interface TargetValue {
  target: TargetInput;
  grams: number;
  kidneyFlag: boolean;
  weightKg?: number;
}

interface Evaluation {
  ok: boolean;
  /** Message to show. An error when `ok` is false, otherwise a gentle notice (or none). */
  message?: string;
  value?: TargetValue;
}

const num = (s: string): number | undefined => {
  const t = s.trim();
  if (t === '') return undefined;
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
};

function evaluate(f: {
  kidney: boolean;
  choice: Choice | null;
  custom: string;
  perKg: string;
  weight: string;
  clinician: string;
}): Evaluation & { touched: boolean } {
  const range = `Enter a number between ${ABSOLUTE_MIN_G} and ${ABSOLUTE_MAX_G} g.`;

  if (f.kidney) {
    const g = num(f.clinician);
    if (g === undefined) return { ok: false, touched: false };
    const r = resolveTarget({ kind: 'clinician', grams: g }, { kidneyFlag: true });
    return r.ok
      ? {
          ok: true,
          touched: true,
          value: { target: { kind: 'clinician', grams: g }, grams: r.grams, kidneyFlag: true },
        }
      : { ok: false, touched: true, message: `Use the number your care team gave you. ${range}` };
  }

  const w = num(f.weight);
  if (w !== undefined && !(w >= 20 && w <= 400)) {
    return {
      ok: false,
      touched: true,
      message: 'Enter your weight in kilograms, between 20 and 400.',
    };
  }
  const weightKg = w;
  const finish = (
    target: TargetInput,
    ctxWeight: number | undefined,
    touched = true,
  ): Evaluation & { touched: boolean } => {
    const r = resolveTarget(target, { kidneyFlag: false, weightKg: ctxWeight });
    if (r.ok) {
      return {
        ok: true,
        touched,
        message:
          r.notice === 'LOW_TARGET'
            ? 'This is below 0.5 g/kg a day for your weight. You can keep it. It may help to talk it over with your care team.'
            : undefined,
        value: { target, grams: r.grams, kidneyFlag: false, weightKg },
      };
    }
    if (r.reason === 'ABOVE_MAX') {
      return {
        ok: false,
        touched,
        message: `Targets above 2.0 g/kg a day aren't available here${r.maxGrams ? ` (about ${Math.floor(r.maxGrams)} g for your weight)` : ''}. Please talk to your care team about a number that fits you.`,
      };
    }
    if (r.reason === 'PERKG_RANGE') {
      return { ok: false, touched, message: `Choose between ${PERKG_MIN} and ${PERKG_MAX} g/kg.` };
    }
    return { ok: false, touched, message: ctxWeight ? 'Enter a positive number of grams.' : range };
  };

  switch (f.choice) {
    case null:
      return { ok: false, touched: false };
    case '80':
    case '100':
    case '120':
      return finish({ kind: 'preset', grams: Number(f.choice) as 80 | 100 | 120 }, weightKg, false);
    case 'custom': {
      const g = num(f.custom);
      if (g === undefined) return { ok: false, touched: false };
      return finish({ kind: 'custom', grams: g, weightKg }, weightKg);
    }
    case 'perkg': {
      const k = num(f.perKg);
      if (k === undefined) return { ok: false, touched: false };
      if (weightKg === undefined) {
        return { ok: false, touched: true, message: 'Add your weight in kilograms to use g/kg.' };
      }
      return finish({ kind: 'perKg', gPerKg: k, weightKg }, weightKg);
    }
  }
}

function initialChoice(t: TargetInput | undefined): Choice | null {
  if (!t) return null;
  if (t.kind === 'preset') return String(t.grams) as Choice;
  if (t.kind === 'custom') return 'custom';
  if (t.kind === 'perKg') return 'perkg';
  return null;
}

/**
 * Target picker. Uses `resolveTarget`, so the engine's rejections and low-target notice show inline.
 * With the kidney flag set it asks for the clinician's number and pre-selects nothing.
 */
export function TargetForm({
  initial,
  submitLabel,
  onSubmit,
  onSkip,
}: {
  initial?: { target?: TargetInput; kidneyFlag?: boolean; weightKg?: number };
  submitLabel: string;
  onSubmit(v: TargetValue): void;
  /** Called with the kidney flag and weight when the user skips picking a target. */
  onSkip?(v: { kidneyFlag: boolean; weightKg?: number }): void;
}) {
  const t = initial?.target;
  const [kidney, setKidney] = useState(initial?.kidneyFlag ?? false);
  const [choice, setChoice] = useState<Choice | null>(
    initial?.kidneyFlag ? null : initialChoice(t),
  );
  const [custom, setCustom] = useState(t?.kind === 'custom' ? String(t.grams) : '');
  const [perKg, setPerKg] = useState(t?.kind === 'perKg' ? String(t.gPerKg) : '');
  const [weight, setWeight] = useState(initial?.weightKg ? String(initial.weightKg) : '');
  const [clinician, setClinician] = useState(t?.kind === 'clinician' ? String(t.grams) : '');
  const [submitted, setSubmitted] = useState(false);

  const ev = evaluate({ kidney, choice, custom, perKg, weight, clinician });
  const showMessage = ev.message && (ev.touched || submitted);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (ev.ok && ev.value) onSubmit(ev.value);
  };

  return (
    <form onSubmit={submit} noValidate>
      <label className="choice">
        <input type="checkbox" checked={kidney} onChange={(e) => setKidney(e.target.checked)} />I
        have kidney disease
      </label>

      {kidney ? (
        <div>
          <p>
            Protein needs can be different with kidney disease, so Hauntein does not suggest a
            number. Please enter the one your care team gave you.
          </p>
          <label className="label" htmlFor="clinician-grams">
            Daily protein target from your care team (g)
          </label>
          <input
            id="clinician-grams"
            className="field"
            inputMode="decimal"
            value={clinician}
            onChange={(e) => setClinician(e.target.value)}
            aria-describedby="target-message"
          />
        </div>
      ) : (
        <>
          <fieldset>
            <legend>Daily protein target</legend>
            {(['80', '100', '120'] as const).map((g) => (
              <label className="choice" key={g}>
                <input
                  type="radio"
                  name="target"
                  checked={choice === g}
                  onChange={() => setChoice(g)}
                />
                {g} g
              </label>
            ))}
            <label className="choice">
              <input
                type="radio"
                name="target"
                checked={choice === 'custom'}
                onChange={() => setChoice('custom')}
              />
              Custom grams
            </label>
            <label className="choice">
              <input
                type="radio"
                name="target"
                checked={choice === 'perkg'}
                onChange={() => setChoice('perkg')}
              />
              By weight ({PERKG_MIN}–{PERKG_MAX} g/kg)
            </label>
          </fieldset>
          {choice === 'custom' && (
            <div>
              <label className="label" htmlFor="custom-grams">
                Custom target (g per day)
              </label>
              <input
                id="custom-grams"
                className="field"
                inputMode="decimal"
                value={custom}
                onChange={(e) => setCustom(e.target.value)}
                aria-describedby="target-message"
              />
            </div>
          )}
          {choice === 'perkg' && (
            <div>
              <label className="label" htmlFor="per-kg">
                Grams per kg ({PERKG_MIN}–{PERKG_MAX})
              </label>
              <input
                id="per-kg"
                className="field"
                inputMode="decimal"
                value={perKg}
                onChange={(e) => setPerKg(e.target.value)}
                aria-describedby="target-message"
              />
            </div>
          )}
          <label className="label" htmlFor="weight-kg">
            Weight in kg (optional)
          </label>
          <input
            id="weight-kg"
            className="field"
            inputMode="decimal"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            aria-describedby="target-message"
          />
        </>
      )}

      <div id="target-message" role={ev.ok ? 'status' : 'alert'}>
        {showMessage && (
          <p className={`notice ${ev.ok ? '' : 'font-bold'}`} data-testid="target-message">
            {ev.message}
          </p>
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="submit" className="btn primary">
          {submitLabel}
        </button>
        {onSkip && (
          <button
            type="button"
            className="btn"
            onClick={() =>
              onSkip({
                kidneyFlag: kidney,
                weightKg: num(weight) && !kidney ? num(weight) : undefined,
              })
            }
          >
            Skip for now
          </button>
        )}
      </div>
      {submitted && !ev.ok && !ev.message && (
        <p className="notice" role="alert">
          {kidney
            ? "Enter your care team's number, or skip for now."
            : 'Pick a target, or skip for now.'}
        </p>
      )}
    </form>
  );
}
