import { BooSays } from './parts/Boo';
import { DISCLAIMER, FREE_TIER_NOTICE, USDA_CREDIT } from './copy';
import { useApp } from './store';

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
          A photo reader names foods and guesses a portion range. Protein grams come only from USDA
          FoodData Central, so every amount is shown as a range until you tighten it.
        </p>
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
