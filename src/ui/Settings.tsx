import { useState } from 'react';
import { BooSays } from './parts/Boo';
import { CadenceFields, ExclusionFields, TargetForm, WeekdayField } from './parts/Fields';
import { useApp } from './store';

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Settings() {
  const { settings, demo, memoryFallback } = useApp();
  const { saveSettings, exportJson, deleteEverything, go } = useApp.getState();
  const [saved, setSaved] = useState('');
  const [confirming, setConfirming] = useState(false);
  if (!settings) return null;

  return (
    <>
      <h1 className="h1">Settings</h1>
      <BooSays state="LINGERING">
        Everything here stays on this device. Change what you like.
      </BooSays>

      <section className="card" aria-labelledby="rhythm-title">
        <h2 className="h2" id="rhythm-title">
          Medication rhythm
        </h2>
        <CadenceFields
          value={settings.cadence}
          onChange={(cadence) =>
            void saveSettings({
              cadence,
              doseWeekday: cadence === 'weekly' ? settings.doseWeekday : undefined,
            })
          }
        />
        {settings.cadence === 'weekly' && (
          <WeekdayField
            value={settings.doseWeekday}
            onChange={(d) => void saveSettings({ doseWeekday: d })}
          />
        )}
      </section>

      <section className="card" aria-labelledby="target-title">
        <h2 className="h2" id="target-title">
          Daily protein target
        </h2>
        <p className="mt-0" data-testid="current-target">
          {settings.targetGrams === undefined
            ? 'No target set.'
            : `Current target: ${Math.round(settings.targetGrams)} g.`}
        </p>
        <TargetForm
          key={`${settings.targetGrams}-${settings.kidneyFlag}`}
          submitLabel="Save target"
          initial={{
            target: settings.target,
            kidneyFlag: settings.kidneyFlag,
            weightKg: settings.weightKg,
          }}
          onSubmit={(v) => {
            void saveSettings({
              target: v.target,
              targetGrams: v.grams,
              kidneyFlag: v.kidneyFlag,
              weightKg: v.weightKg,
            });
            setSaved('Target saved.');
          }}
        />
        <p role="status" className="muted mb-0" data-testid="target-saved">
          {saved}
        </p>
      </section>

      <section className="card" aria-labelledby="excl-title">
        <h2 className="h2" id="excl-title">
          Suggestions
        </h2>
        <ExclusionFields
          value={settings.excluded}
          onChange={(excluded) => void saveSettings({ excluded })}
        />
      </section>

      <section className="card" aria-labelledby="pause-title">
        <h2 className="h2" id="pause-title">
          Pause tracking
        </h2>
        <label className="choice">
          <input
            type="checkbox"
            role="switch"
            checked={settings.pauseTracking}
            onChange={(e) => void saveSettings({ pauseTracking: e.target.checked })}
          />
          Pause tracking
        </label>
        <p className="muted mb-0">
          While paused, the meter and suggestions are hidden. Nothing is deleted.
        </p>
      </section>

      <section className="card" aria-labelledby="data-title">
        <h2 className="h2" id="data-title">
          Your data
        </h2>
        <p className="mt-0">
          {memoryFallback
            ? "This browser isn't saving anything right now, so settings, meals and check-ins are lost when you close the page. Reloading won't help. Open Hauntein in a normal window to keep them."
            : 'Settings, meals and check-ins are stored on this device only. No account is needed.'}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            className="btn"
            onClick={() => void exportJson().then((t) => download('hauntein-export.json', t))}
          >
            Export my data
          </button>
          {!confirming && (
            <button className="btn warn" onClick={() => setConfirming(true)}>
              Delete all data
            </button>
          )}
          {demo && (
            <a className="btn" href={globalThis.location.pathname}>
              Exit demo
            </a>
          )}
        </div>
        {confirming && (
          <div
            className="notice"
            role="group"
            aria-labelledby="confirm-title"
            data-testid="confirm-delete"
          >
            <p className="font-bold" id="confirm-title">
              Delete everything on this device?
            </p>
            <p>This erases your settings, meals and check-ins. It can't be undone.</p>
            <div className="flex flex-wrap gap-2">
              <button className="btn warn" onClick={() => void deleteEverything()}>
                Yes, delete everything
              </button>
              <button className="btn" autoFocus onClick={() => setConfirming(false)}>
                Keep my data
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="card" aria-labelledby="about-link-title">
        <h2 className="h2" id="about-link-title">
          About
        </h2>
        <button className="btn" onClick={() => go('about')}>
          About Hauntein
        </button>
      </section>
    </>
  );
}
