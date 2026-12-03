import { gapCopy } from '../domain/gapCopy';
import { BooSays } from './parts/Boo';
import { DISCLAIMER, FREE_TIER_NOTICE, USDA_CREDIT } from './copy';
import { useApp } from './store';

/** Worked example for a 100 g target. The words come from the same function the meter uses. */
const EXAMPLES = [
  { eaten: 'Eaten 40–70 g', range: { lo: 40, hi: 70 } },
  { eaten: 'Eaten 88–130 g', range: { lo: 88, hi: 130 } },
  { eaten: 'Eaten 100–140 g', range: { lo: 100, hi: 140 } },
] as const;

export function About() {
  const go = useApp((s) => s.go);
  return (
    <>
      <h1 className="h1">About Hauntein</h1>
      <BooSays state="LINGERING">
        I'm Boo. I keep an eye on protein so you don't have to count in your head.
      </BooSays>

      <section className="card" aria-labelledby="about-disc">
        <h2 className="h2" id="about-disc">
          Please read
        </h2>
        <p className="m-0" data-testid="about-disclaimer">
          {DISCLAIMER}
        </p>
      </section>

      <section className="card" aria-labelledby="about-how">
        <h2 className="h2" id="about-how">
          How the numbers work
        </h2>
        <p className="mt-0">
          A photo reader names foods and guesses a portion range. Protein grams come from USDA
          FoodData Central values (never from the photo reader), so every amount is shown as a range
          until you tighten it.
        </p>
        <p className="mt-0">
          The ghost is banished only when the low end of the range reaches your target. Example with
          a 100 g target:
        </p>
        <ul className="mt-0" data-testid="about-example">
          {EXAMPLES.map((x) => {
            const c = gapCopy(100, x.range);
            return (
              <li key={x.eaten}>
                {x.eaten}: <strong>{c.headline}.</strong> {c.detail}
              </li>
            );
          })}
        </ul>
        <p className="mb-0" data-testid="usda-credit">
          {USDA_CREDIT}
        </p>
      </section>

      <section className="card" aria-labelledby="about-privacy">
        <h2 className="h2" id="about-privacy">
          Privacy
        </h2>
        <p className="mt-0">
          Your settings, meals and check-ins stay on this device. There are no accounts.
        </p>
        <p className="mb-0">{FREE_TIER_NOTICE}</p>
      </section>

      <button className="btn mt-4" onClick={() => go('settings')}>
        Back to Settings
      </button>
    </>
  );
}
