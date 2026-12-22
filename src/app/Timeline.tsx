import { timeline, timelineText, ui } from '../content/content.ts';
import type { TimelineEntry } from '../content/schema.ts';
import { useApp } from './store.ts';

const FIRST = 1830;
const LAST = 1920;
const DECADES = Array.from({ length: (LAST - FIRST) / 10 + 1 }, (_, i) => FIRST + i * 10);
/** Across the chart, in percent. */
const across = (year: number) => ((year - FIRST) / (LAST - FIRST)) * 100;
/** The middle of a row, in percent. */
const down = (row: number) => ((row + 0.5) / timeline.length) * 100;

function Influences() {
  const row = (id: string) => timeline.findIndex((t) => t.id === id);
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {timeline.flatMap((from) =>
        from.influences.map((id) => {
          const to = timeline[row(id)]!;
          const x1 = across(Math.max(from.start, Math.min(to.start - 6, from.end)));
          const x2 = across(to.start) + 1.5;
          const y1 = down(row(from.id)) + 7;
          const y2 = down(row(id)) - 7;
          return <path key={from.id + id} d={`M${x1} ${y1}C${x1} ${y2} ${x2} ${y1} ${x2} ${y2}`} />;
        }),
      )}
    </svg>
  );
}

function Bar({ entry }: { entry: TimelineEntry }) {
  const enter = useApp((s) => s.enter);
  const { name, note } = timelineText[entry.id]!;
  const oneYear = entry.start === entry.end;
  const years = oneYear ? entry.start : `${entry.start}–${entry.end}`;
  const style = oneYear
    ? { left: `${across(entry.start)}%` }
    : { left: `${across(entry.start)}%`, width: `${across(entry.end) - across(entry.start)}%` };
  return (
    <li className={oneYear ? 'moment' : undefined}>
      <div className="bar" style={style}>
        <h2>
          {name} <span>{years}</span>
        </h2>
        <p>{note}</p>
        {entry.open ? (
          <div className="ways-in">
            <button type="button" onClick={() => enter('student')}>
              {ui.enterHall}
            </button>
            <button type="button" className="quiet" onClick={() => enter('teacher')}>
              {ui.teachHall}
            </button>
          </div>
        ) : (
          <p className="later">{ui.comingLater}</p>
        )}
      </div>
    </li>
  );
}

export function Timeline() {
  const showSources = useApp((s) => s.showSources);
  return (
    <main className="timeline">
      <h1>{ui.courseTitle}</h1>
      <p className="purpose">{ui.coursePurpose}</p>
      <div className="chart">
        <div className="years" aria-hidden="true">
          {DECADES.map((year) => (
            <span key={year} style={{ left: `${across(year)}%` }}>
              {year < LAST && year}
            </span>
          ))}
        </div>
        <Influences />
        <ol aria-label={ui.timelineLabel}>
          {timeline.map((entry) => (
            <Bar key={entry.id} entry={entry} />
          ))}
        </ol>
      </div>
      <div className="below">
        <p>{ui.workingDates}</p>
        <button type="button" className="quiet" onClick={showSources}>
          {ui.sourcesPage.title}
        </button>
      </div>
    </main>
  );
}
