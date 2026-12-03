import { useId, useState } from 'react';
import { gapCopy } from '../domain/gapCopy';
import { mathRows } from '../domain/mathCopy';
import { eatenForDay } from '../domain/ghost';
import { add, display, scale, sum } from '../domain/interval';
import { itemProtein, toDayLogs } from '../domain/model';
import { curatedEntries } from '../data/curated';
import { errorTitle } from '../services/errors';
import { fdcSourceUrl, type Match } from '../services/match';
import { currentPortion, toFoodItem, type DraftItem } from './draft';
import { BooSays, Boo } from './parts/Boo';
import { ErrorState } from './parts/States';
import { FREE_TIER_NOTICE } from './copy';
import { retryHint } from './retry-hint';
import { useApp } from './store';

const SIZES = [
  { id: 'S', label: 'Small' },
  { id: 'M', label: 'Medium' },
  { id: 'L', label: 'Large' },
] as const;

/** Collapsed by default. Native <details> gives Enter/Space, expanded state and focus for free. */
function TrustExplainer({ photo, items }: { photo: boolean; items: DraftItem[] }) {
  const math = mathRows(
    items.map((i) => ({
      name: i.label,
      portion: currentPortion(i),
      per100g: i.match?.proteinPer100g,
    })),
  );
  return (
    <details className="card trust" data-testid="trust-explainer">
      <summary className="cursor-pointer font-bold">How this range is made</summary>
      <ul className="mb-0 mt-2 pl-5">
        <li>
          {photo
            ? 'The photo model only named the food and a portion range (in Demo Mode, a ready-made sample). It never supplies protein.'
            : 'You chose the foods and portions here. No photo was read for this meal.'}
        </li>
        <li>
          Protein per 100 g comes from USDA FoodData Central values. The curated foods are checked
          against it. Each food shows its source; USDA foods link to the record. The model never
          supplies protein.
        </li>
        <li>The range is always shown, never a single exact number.</li>
        <li>Only the low end counts toward banishing the ghost. The high end never does.</li>
        <li>You can change any food or portion before you log the meal.</li>
      </ul>
      {math.rows.length > 0 && (
        <ul className="m-0 mt-3 list-none p-0 text-sm" data-testid="math-panel">
          {math.rows.map((r, i) => (
            <li
              key={i}
              className="break-words border-t border-white/10 py-2 tabular-nums"
              data-testid="math-row"
            >
              {r.text}
            </li>
          ))}
          <li
            className="break-words border-t border-white/10 py-2 font-bold tabular-nums"
            data-testid="math-total"
          >
            {math.total.text}
          </li>
          <li className="break-words py-1" data-testid="math-low">
            {math.lowLine}
          </li>
        </ul>
      )}
    </details>
  );
}

function MatchChip({ match }: { match: Match }) {
  return (
    <p className="m-0" data-testid="fdc-chip">
      <span className="badge">
        {match.fdcId === null ? 'Curated list' : `USDA ${match.dataType}`}
      </span>{' '}
      {match.description} · {match.proteinPer100g} g protein per 100 g{' '}
      {match.fdcId === null ? (
        <span className="muted">(not matched to a USDA record yet)</span>
      ) : (
        <a
          className="text-accent underline"
          href={fdcSourceUrl(match.fdcId)}
          target="_blank"
          rel="noopener noreferrer"
        >
          USDA source record
          <span className="sr-only"> for {match.description} (opens in a new tab)</span>
        </a>
      )}
    </p>
  );
}

function ItemCard({ item }: { item: DraftItem }) {
  const { patchDraftItem, setChoice, removeDraftItem, chooseMatch, searchMatch } =
    useApp.getState();
  const uid = useId();
  const [changing, setChanging] = useState(false);
  const [query, setQuery] = useState(item.label);
  const portion = currentPortion(item);
  const weighed = item.choice?.kind === 'weighed' ? item.choice.grams : undefined;
  const sizeValue = item.choice?.kind === 'size' ? item.choice.size : undefined;
  const mid = Math.round((item.original.lo + item.original.hi) / 2);
  const search = () => void searchMatch(item.id, query || item.label);

  return (
    <li className="card" data-testid="draft-item">
      <label className="label mt-0" htmlFor={`${uid}-name`}>
        Food name
      </label>
      <div className="flex gap-2">
        <input
          id={`${uid}-name`}
          className="field"
          value={item.label}
          onChange={(e) => {
            patchDraftItem(item.id, { label: e.target.value });
            setQuery(e.target.value);
          }}
        />
        <button
          className="btn"
          aria-label={`Remove ${item.label}`}
          onClick={() => removeDraftItem(item.id)}
        >
          Remove
        </button>
      </div>

      {item.confidence !== undefined && (
        <p className="muted mb-0" data-testid="confidence">
          {item.confidence >= 0.7
            ? "Boo's read of this one: fairly clear."
            : 'Boo is unsure about this one. Check the name and portion.'}
        </p>
      )}
      <p className="mb-0">
        Portion: <strong data-testid="portion">{display(portion)}</strong>
        {item.choice && item.choice.kind !== 'weighed' && (
          <span className="muted"> (first guess {display(item.original)})</span>
        )}
      </p>

      <fieldset>
        <legend>Portion size for {item.label}</legend>
        <div className="grid grid-cols-2 gap-x-2">
          {SIZES.map((s) => (
            <label className="choice" key={s.id}>
              <input
                type="radio"
                name={`${uid}-size`}
                checked={sizeValue === s.id}
                onChange={() => setChoice(item.id, { kind: 'size', size: s.id })}
              />
              {s.label}
            </label>
          ))}
          <label className="choice">
            <input
              type="radio"
              name={`${uid}-size`}
              checked={weighed !== undefined}
              onChange={() => setChoice(item.id, { kind: 'weighed', grams: mid })}
            />
            Weighed
          </label>
          <label className="choice">
            <input
              type="radio"
              name={`${uid}-size`}
              checked={item.choice === null}
              onChange={() => setChoice(item.id, null)}
            />
            Not sure
          </label>
        </div>
      </fieldset>
      {weighed !== undefined && (
        <div>
          <label className="label" htmlFor={`${uid}-grams`}>
            Weighed amount (g) for {item.label}
          </label>
          <input
            id={`${uid}-grams`}
            className="field"
            inputMode="decimal"
            value={weighed}
            onChange={(e) => {
              const g = Number(e.target.value);
              if (e.target.value.trim() !== '' && Number.isFinite(g) && g >= 0 && g <= 3000) {
                setChoice(item.id, { kind: 'weighed', grams: g });
              }
            }}
          />
        </div>
      )}

      <div className="mt-3" role="status">
        {item.matchState === 'pending' && (
          <p className="muted m-0">Looking up USDA FoodData Central…</p>
        )}
        {item.match && <MatchChip match={item.match} />}
        {item.match && (
          <p className="mb-0 mt-2 font-bold" data-testid="item-protein">
            Protein: {display(itemProtein(toFoodItem(item)!))}
          </p>
        )}
        {(item.matchState === 'none' || item.matchState === 'error') && (
          <p className="notice" data-testid="no-match">
            {item.matchState === 'none'
              ? "USDA has no record that matches this food. Trying the same name again won't help. Search for another name below."
              : "The USDA food search didn't work just now. Try the search again in a moment, or pick a food from the list."}
          </p>
        )}
      </div>

      <button
        className="btn mt-2"
        aria-expanded={changing || !item.match}
        onClick={() => setChanging((c) => !c)}
      >
        {item.match ? 'Change match' : 'Find a match'}
      </button>
      {(changing || !item.match) && (
        <div className="mt-2">
          {item.alternatives.length > 0 && (
            <fieldset>
              <legend>USDA matches for {item.label}</legend>
              {item.alternatives.slice(0, 5).map((m) => (
                <label className="choice" key={`${m.fdcId}-${m.description}`}>
                  <input
                    type="radio"
                    name={`${uid}-match`}
                    checked={
                      item.match?.description === m.description && item.match?.fdcId === m.fdcId
                    }
                    onChange={() => chooseMatch(item.id, m)}
                  />
                  <span>
                    {m.description} <span className="muted">({m.proteinPer100g} g/100 g)</span>
                  </span>
                </label>
              ))}
            </fieldset>
          )}
          <label className="label" htmlFor={`${uid}-search`}>
            Search for another food
          </label>
          <div className="flex gap-2">
            <input
              id={`${uid}-search`}
              className="field"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') search();
              }}
            />
            <button className="btn" onClick={search}>
              Search
            </button>
          </div>
          <div role="status" data-testid="item-note">
            {item.note && <p className="muted">{item.note}</p>}
          </div>
        </div>
      )}
    </li>
  );
}

function AddFood() {
  const addDraftFood = useApp((s) => s.addDraftFood);
  const uid = useId();
  const foods = [...curatedEntries].sort((a, b) => a.name.localeCompare(b.name));
  const [id, setId] = useState(foods[0].id);
  const [grams, setGrams] = useState('');
  const g = Number(grams);
  const valid = grams.trim() !== '' && Number.isFinite(g) && g > 0 && g <= 3000;

  return (
    <section className="card" aria-labelledby={`${uid}-t`}>
      <h2 className="h2" id={`${uid}-t`}>
        Add a food by hand
      </h2>
      <label className="label" htmlFor={`${uid}-food`}>
        Food
      </label>
      <select
        id={`${uid}-food`}
        className="field"
        value={id}
        onChange={(e) => setId(e.target.value)}
      >
        {foods.map((f) => (
          <option key={f.id} value={f.id}>
            {f.name}
          </option>
        ))}
      </select>
      <label className="label" htmlFor={`${uid}-grams`}>
        Amount (g)
      </label>
      <input
        id={`${uid}-grams`}
        className="field"
        inputMode="decimal"
        value={grams}
        onChange={(e) => setGrams(e.target.value)}
        aria-describedby={`${uid}-hint`}
      />
      <p className="muted" id={`${uid}-hint`}>
        {grams.trim() !== '' && !valid
          ? 'Enter grams between 1 and 3000.'
          : 'A kitchen scale gives the tightest range.'}
      </p>
      <button
        className="btn"
        disabled={!valid}
        onClick={() => {
          const e = foods.find((f) => f.id === id)!;
          addDraftFood(
            {
              fdcId: e.fdcId,
              description: e.name,
              dataType: e.dataType ?? 'Bundled list',
              proteinPer100g: e.proteinPer100g,
            },
            g,
          );
          setGrams('');
        }}
      >
        Add food
      </button>
    </section>
  );
}

export function Review() {
  const draft = useApp((s) => s.draft);
  const settings = useApp((s) => s.settings);
  const meals = useApp((s) => s.meals);
  const today = useApp((s) => s.today);
  const { cancelDraft, confirmDraft, startManual, retryPhoto } = useApp.getState();
  if (!draft) return null;

  if (draft.status === 'loading') {
    return (
      <>
        <h1 className="h1">Reading your plate</h1>
        <div role="status" className="card flex items-center gap-3" data-testid="loading">
          <Boo state="LINGERING" size={72} label="Boo the ghost, looking at your plate" />
          <p className="m-0">Boo is looking at your plate. This can take a few seconds.</p>
        </div>
      </>
    );
  }

  if (draft.status === 'error' && draft.error) {
    const e = draft.error;
    const hint = retryHint(e.code, e.retryAfter);
    return (
      <>
        <h1 className="h1">Meal photo</h1>
        <ErrorState
          title={errorTitle(e.code)}
          actions={
            <>
              {e.fallbacks.includes('demo') && (
                <button
                  className="btn primary"
                  onClick={() => globalThis.location.assign('?demo=1')}
                >
                  Try Demo Mode
                </button>
              )}
              {e.fallbacks.includes('manual') && (
                <button className="btn" onClick={startManual}>
                  Add by hand
                </button>
              )}
              {e.canRetry && (
                <button className="btn" onClick={() => void retryPhoto()}>
                  Try again
                </button>
              )}
              <button className="btn" onClick={cancelDraft}>
                Back to Today
              </button>
            </>
          }
        >
          {e.message}
          {hint && ` ${hint}`}
        </ErrorState>
      </>
    );
  }

  const matched = draft.items.filter((i) => i.match);
  const total = sum(matched.map((i) => scale(currentPortion(i), i.match!.proteinPer100g)));
  const allMatched = draft.items.length > 0 && matched.length === draft.items.length;
  const target = settings?.targetGrams;
  const after =
    target !== undefined && !settings?.pauseTracking && matched.length > 0
      ? gapCopy(target, add(eatenForDay(toDayLogs(meals), today), total))
      : null;

  return (
    <>
      <h1 className="h1">Review this meal</h1>
      <BooSays state="LINGERING">
        {draft.items.length === 0
          ? 'Add a food by hand to get started.'
          : 'Check the foods and portions. A narrower portion gives a narrower range.'}
      </BooSays>
      {draft.live && (
        <p className="notice" data-testid="free-tier-notice">
          {FREE_TIER_NOTICE}
        </p>
      )}
      <ul className="m-0 list-none p-0">
        {draft.items.map((i) => (
          <ItemCard key={i.id} item={i} />
        ))}
      </ul>
      <TrustExplainer photo={draft.items.some((i) => i.source === 'vision')} items={draft.items} />
      <AddFood />
      <section className="card" aria-labelledby="total-title">
        <h2 className="h2" id="total-title">
          Meal total
        </h2>
        <p className="m-0 text-lg font-bold" data-testid="meal-total">
          {display(total)} protein
        </p>
        {after && (
          <p className="mb-0 mt-2" data-testid="meal-after">
            <strong>After this meal: {after.headline}.</strong>{' '}
            <span className="muted">{after.detail}</span>
          </p>
        )}
        {!allMatched && draft.items.length > 0 && (
          <p className="muted mb-0">Every food needs a match before it can be logged.</p>
        )}
        <div role="alert" data-testid="save-error">
          {draft.saveError && <p className="notice">{draft.saveError}</p>}
        </div>
        <div className="mt-3 flex gap-2">
          <button
            className="btn primary"
            disabled={!allMatched}
            onClick={() => void confirmDraft()}
          >
            Log this meal
          </button>
          <button className="btn" onClick={cancelDraft}>
            Cancel
          </button>
        </div>
      </section>
    </>
  );
}
