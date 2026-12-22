import { scriptFor, ui } from '../content/content.ts';
import { STOP_IDS } from '../content/schema.ts';
import { useApp } from './store.ts';

/** Next, Back and the script. It sits in its own row below the hall. */
export function TeacherBar() {
  const { stop, script, step, toggleScript } = useApp();
  const index = STOP_IDS.indexOf(stop);
  const count = ui.stepCount.replace('{step}', String(index + 1)).replace('{total}', String(STOP_IDS.length));
  return (
    <section className="teacher-bar" aria-label={ui.scriptLabel}>
      <div className="route">
        <button type="button" disabled={index === 0} onClick={() => step(-1)}>
          {ui.back}
        </button>
        <button type="button" disabled={index === STOP_IDS.length - 1} onClick={() => step(1)}>
          {ui.next}
        </button>
        <p aria-live="polite">{count}</p>
        <button type="button" className="quiet last" aria-expanded={script} onClick={toggleScript}>
          {script ? ui.hideScript : ui.showScript}
        </button>
      </div>
      {script && <p className="script">{scriptFor(stop)}</p>}
    </section>
  );
}
