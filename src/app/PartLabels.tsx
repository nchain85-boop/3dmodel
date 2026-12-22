import { partText } from '../content/content.ts';
import { BUILDING_PARTS } from '../content/schema.ts';
import { isBuildView, useApp } from './store.ts';

/** Names and materials of the building parts, each with a line to its part. LabelPlacer moves them. */
export function PartLabels() {
  const state = useApp();
  if (!isBuildView(state)) return null;
  const visible = BUILDING_PARTS.filter((part) => !state.hiddenParts.includes(part));
  return (
    <div className="part-labels">
      <svg aria-hidden="true">
        {visible.map((part) => (
          <line key={part} data-part={part} />
        ))}
      </svg>
      {visible.map((part) => (
        <p key={part} data-part={part}>
          <b>{partText[part].name}</b>
          {partText[part].material}
        </p>
      ))}
    </div>
  );
}
