import { partText, ui } from '../content/content.ts';
import { BUILDING_PARTS } from '../content/schema.ts';
import { Evidence } from './Evidence.tsx';
import { PanelFrame } from './PanelFrame.tsx';
import { useApp } from './store.ts';

/** Controls for pulling the hall apart, with a fact about each part. */
export function BuildPanel() {
  const { apart, hiddenParts, setApart, togglePart } = useApp();
  return (
    <PanelFrame title={ui.build.title}>
      <div className="key-idea">
        <p>{ui.build.keyIdea}</p>
      </div>
      <div className="slider">
        <label htmlFor="apart">{ui.build.slider}</label>
        <input
          id="apart"
          type="range"
          min={0}
          max={100}
          value={Math.round(apart * 100)}
          onChange={(e) => setApart(Number(e.target.value) / 100)}
        />
        <span aria-hidden="true">{ui.build.whole}</span>
        <span aria-hidden="true">{ui.build.apart}</span>
      </div>
      <fieldset>
        <legend>{ui.build.show}</legend>
        {BUILDING_PARTS.map((part) => (
          <div key={part} className="part">
            <label>
              <input type="checkbox" checked={!hiddenParts.includes(part)} onChange={() => togglePart(part)} />
              {partText[part].name}
            </label>
            <p>{partText[part].text}</p>
            <Evidence {...partText[part]} />
          </div>
        ))}
      </fieldset>
    </PanelFrame>
  );
}
