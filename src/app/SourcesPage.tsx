import { exhibits, exhibitText, partText, reactions, sources, ui } from '../content/content.ts';
import { BUILDING_PARTS, type Fact } from '../content/schema.ts';
import { useApp } from './store.ts';

/** Where each source is used, by name. */
function usesOf(id: string): string[] {
  const facts = (expanded: object | null) => Object.values(expanded ?? {}).filter((f): f is Fact => typeof f === 'object');
  return [
    ...exhibits
      .filter((e) => e.sourceIds.includes(id) || facts(exhibitText[e.id].expanded).some((f) => f.sourceIds.includes(id)))
      .map((e) => exhibitText[e.id].name),
    ...(BUILDING_PARTS.some((p) => partText[p].sourceIds.includes(id)) ? [ui.build.title] : []),
    ...(reactions.some((r) => r.sourceId === id) ? [ui.reactions.title] : []),
  ];
}

export function SourcesPage() {
  const showTimeline = useApp((s) => s.showTimeline);
  const open = reactions.filter((r) => r.status === 'to-be-checked');
  return (
    <main className="plain sources">
      <button type="button" onClick={showTimeline}>
        {ui.timeline}
      </button>
      <h1>{ui.sourcesPage.title}</h1>
      <p>{ui.sourcesPage.credits}</p>
      <h2>{ui.status['to-be-checked']}</h2>
      <ul>
        {open.map((r) => (
          <li key={r.id}>
            {r.person}, {r.date}: {ui.checkNotes[r.checkNote as keyof typeof ui.checkNotes]}.
          </li>
        ))}
        <li>{ui.workingDates}</li>
      </ul>
      <h2>{ui.sources}</h2>
      <ul>
        {[...sources.values()]
          .toSorted((a, b) => a.author.localeCompare(b.author) || a.title.localeCompare(b.title))
          .map(({ id, author, title, edition, url, dateChecked }) => (
            <li key={id}>
              <a href={url} target="_blank" rel="noreferrer">
                {author}, {title}
              </a>
              {edition && `, ${edition}`}. {ui.sourcesPage.checked.replace('{date}', dateChecked)}
              {usesOf(id).length > 0 && (
                <>
                  {' '}
                  {ui.sourcesPage.usedIn} {usesOf(id).join(', ')}.
                </>
              )}
            </li>
          ))}
      </ul>
    </main>
  );
}
