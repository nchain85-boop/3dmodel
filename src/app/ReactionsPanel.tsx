import { useState } from 'react';
import { reactions, reactionText, sources, ui } from '../content/content.ts';
import { REACTION_SECTIONS, type Reaction, THEMES } from '../content/schema.ts';
import { PanelFrame } from './PanelFrame.tsx';

function Entry({ entry }: { entry: Reaction }) {
  const { type, text, textLanguage, person, date, page, status, checkNote } = entry;
  const { author, title, url } = sources.get(entry.sourceId)!;
  const isSummary = type === 'modern-teaching-summary';
  return (
    <article className="reaction">
      {isSummary ? (
        <p>{reactionText[entry.id]}</p>
      ) : (
        <blockquote lang={textLanguage ?? undefined}>“{text}”</blockquote>
      )}
      <p className="who">{[person, date].filter(Boolean).join(', ')}</p>
      <p className="evidence">
        <b>{ui.reactions.types[type]}</b>. <b className={status}>{ui.status[status]}</b>
        {checkNote && `: ${ui.checkNotes[checkNote as keyof typeof ui.checkNotes]}`}. {ui.source}:{' '}
        <a href={url} target="_blank" rel="noreferrer">
          {author}, {title}
          {page && `, ${(page.includes('–') ? ui.reactions.pages : ui.reactions.page).replace('{page}', page)}`}
        </a>
      </p>
      {!isSummary && (
        <div className="teaching-note">
          <b>{ui.reactions.types['modern-teaching-summary']}</b>
          <p>{reactionText[entry.id]}</p>
        </div>
      )}
    </article>
  );
}

/** What people wrote. The two sections are kept apart, and one theme shows at a time. */
export function ReactionsPanel() {
  const [section, setSection] = useState<Reaction['section']>('voices-of-1851');
  const [chosen, setChosen] = useState<Reaction['theme']>('praise-for-industry');
  const inSection = reactions.filter((r) => r.section === section);
  const themes = THEMES.filter((t) => inSection.some((r) => r.theme === t));
  // Later responses do not cover every theme.
  const theme = themes.includes(chosen) ? chosen : themes[0];

  return (
    <PanelFrame title={ui.reactions.title}>
      <div className="sections">
        {REACTION_SECTIONS.map((s) => (
          <button key={s} type="button" aria-pressed={section === s} onClick={() => setSection(s)}>
            {ui.reactions.sections[s]}
          </button>
        ))}
      </div>
      <p className="note">{ui.reactions.about[section]}</p>
      <div className="themes" role="group" aria-label={ui.reactions.themeLabel}>
        {themes.map((t) => (
          <button key={t} type="button" aria-pressed={theme === t} onClick={() => setChosen(t)}>
            {ui.reactions.themes[t]}
          </button>
        ))}
      </div>
      {inSection
        .filter((r) => r.theme === theme)
        .map((r) => (
          <Entry key={r.id} entry={r} />
        ))}
    </PanelFrame>
  );
}
