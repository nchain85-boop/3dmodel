import { hasPanel, stopLabel } from '../content/content.ts';
import { STOP_IDS } from '../content/schema.ts';
import { isBuildView, useApp } from './store.ts';

/** Labels above the exhibits and the reading stand, for those that can be opened.
 * The current stop has none, because its caption or panel already names it. LabelPlacer moves them with the camera. */
export function Hotspots() {
  const state = useApp();
  const { stop, labels, open } = state;
  if (!labels || isBuildView(state)) return null;
  return STOP_IDS.filter((id) => id !== 'overview' && hasPanel(id) && id !== stop).map((id) => (
      // Not a tab stop: the toolbar and the caption button lead to the same panel.
      <button key={id} type="button" className="hotspot" data-stop={id} tabIndex={-1} onClick={() => open(id)}>
        {stopLabel(id).short}
      </button>
  ));
}
