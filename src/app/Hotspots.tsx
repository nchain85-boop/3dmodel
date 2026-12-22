import { exhibits, openableExhibit, stopLabel } from '../content/content.ts';
import { isBuildView, useApp } from './store.ts';

/** Labels above the exhibits that can be opened. LabelPlacer moves them with the camera. */
export function Hotspots() {
  const state = useApp();
  const { stop, panel, labels, open } = state;
  if (!labels || isBuildView(state)) return null;
  return exhibits
    .filter(({ id }) => openableExhibit(id) && !(id === stop && panel !== 'closed'))
    .map(({ id }) => (
      // Not a tab stop: the toolbar and the caption button lead to the same panel.
      <button key={id} type="button" className="hotspot" data-exhibit={id} tabIndex={-1} onClick={() => open(id)}>
        {stopLabel(id).short}
      </button>
    ));
}
