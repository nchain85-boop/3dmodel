import { exhibits, exhibitText, partText } from '../content/content.ts';
import { BUILDING_PARTS } from '../content/schema.ts';
import { isBuildView, useApp } from './store.ts';

/** Names of the building parts, or of details on the current exhibit, each with a line to it. LabelPlacer moves them. */
export function PartLabels() {
  const state = useApp();
  const exhibit = state.labels && exhibits.find((e) => e.id === state.stop);
  const labels: { id: string; name: string; material?: string }[] = isBuildView(state)
    ? BUILDING_PARTS.filter((id) => !state.hiddenParts.includes(id)).map((id) => ({ id, ...partText[id] }))
    : exhibit
      ? exhibit.details.map(({ id }) => ({ id, name: exhibitText[exhibit.id].details[id]! }))
      : [];
  if (labels.length === 0) return null;
  return (
    <div className="part-labels">
      <svg aria-hidden="true">
        {labels.map(({ id }) => (
          <line key={id} data-part={id} />
        ))}
      </svg>
      {labels.map(({ id, name, material }) => (
        <p key={id} data-part={id}>
          <b>{name}</b>
          {material}
        </p>
      ))}
    </div>
  );
}
