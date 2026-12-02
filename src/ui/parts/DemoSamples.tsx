import { SAMPLE_MEALS } from '../../demo/samples';

/** Demo Mode sample meals. Loaded on demand so the demo fixtures stay out of the first bundle. */
export default function DemoSamples({ onPick }: { onPick: (id: string) => void }) {
  return (
    <div className="mt-3">
      <p className="muted m-0">Demo sample meals (no photo is sent anywhere):</p>
      <div className="mt-2 flex flex-col gap-2">
        {SAMPLE_MEALS.map((m) => (
          <button key={m.id} className="btn" onClick={() => onPick(m.id)}>
            Sample: {m.name}
          </button>
        ))}
      </div>
    </div>
  );
}
