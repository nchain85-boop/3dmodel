import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { EXHIBIT_IDS, type Exhibit, type ExhibitText, type Fact, type Reaction, type Source } from '../src/content/schema.ts';
import { readContent } from './check-content.ts';

/** Writes all the English text to one Markdown file, so that a teacher can read and correct it. */
const input = readContent(join(import.meta.dirname, '..'));
const text = input.text.en!;
const exhibits = text.exhibits as Record<string, ExhibitText>;
const notes = text.reactions as Record<string, string>;
const ui = text.ui as any;
const sources = new Map((input.sources as Source[]).map((s) => [s.id, s]));
const out: string[] = [];
const line = (...words: string[]) => out.push(...words, '');

const evidence = ({ status, sourceIds }: Pick<Fact, 'status' | 'sourceIds'>) =>
  `*${ui.status[status]}. ${sourceIds.map((id) => `[${sources.get(id)!.author}, ${sources.get(id)!.title}](${sources.get(id)!.url})`).join('; ')}*`;

line('# The Great Exhibition: all text for approval');
line('All the teaching text that students and teachers see. Button names are left out. Please correct it here or send your changes.');
line('## Opening screen', '', `**${ui.courseTitle}**`, '', ui.coursePurpose, '', ui.workingDates);
for (const { name, note } of Object.values(text.timeline as Record<string, { name: string; note: string }>))
  line(`**${name}.** ${note}`);
line(`**${ui.sourcesPage.title}.** ${ui.sourcesPage.credits}`);
line('## Overview: how it was built', '', ui.simplified, '', `**${ui.panel.keyIdea}.** ${ui.build.keyIdea}`);
for (const part of Object.values(ui.build.parts) as (Fact & { name: string; material: string })[])
  line(`**${part.name}** (${part.material}). ${part.text}`, '', evidence(part));
line(`**${ui.scriptLabel}.** ${ui.scripts.overview}`);

for (const { id } of (input.exhibits as Exhibit[]).toSorted((a, b) => a.order - b.order)) {
  if (!EXHIBIT_IDS.includes(id)) continue;
  const e = exhibits[id]!;
  line(`## ${e.name}`, '', `${e.dateAndPlace}. ${e.maker}`);
  line(`**${ui.panel.keywords}.** ${e.keywords?.join(', ')}`, '', `**${ui.panel.keyIdea}.** ${e.keyIdea}`);
  line(`**Labels on the model.** ${Object.values(e.details).join('; ')}`);
  for (const [key, fact] of Object.entries(e.expanded ?? {}))
    if (typeof fact === 'string') line(`**${ui.panel[key]}.** ${fact}`);
    else line(`**${ui.panel[key]}.** ${fact.text}`, '', evidence(fact));
  line(`**${ui.scriptLabel}.** ${e.teacherScript}`);
}

line('## Reactions');
for (const r of input.reactions as Reaction[]) {
  line(`**${ui.reactions.sections[r.section]}, ${ui.reactions.themes[r.theme]}.** ${r.person}, ${r.date}`);
  if (r.text) line(`“${r.text}”`);
  line(evidence({ status: r.status, sourceIds: [r.sourceId] }) + (r.checkNote ? ` (${ui.checkNotes[r.checkNote]})` : ''));
  line(`${ui.reactions.types['modern-teaching-summary']}: ${notes[r.id]}`);
}
line(`**${ui.scriptLabel}.** ${ui.scripts.reactions}`);

const file = process.argv[2] ?? 'review-copy.md';
writeFileSync(file, out.join('\n'));
console.log(`Wrote ${file}`);
