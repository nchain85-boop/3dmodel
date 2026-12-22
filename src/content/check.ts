import { z } from 'zod';
import {
  BUILDING_PARTS,
  EXHIBIT_IDS,
  exhibitSchema,
  exhibitTextSchema,
  type Fact,
  partTextSchema,
  reactionSchema,
  sourceSchema,
  timelineSchema,
  timelineTextSchema,
} from './schema.ts';

export type Json = unknown;
export type TextFiles = Record<string, Json>;

export interface ContentInput {
  sources: Json;
  exhibits: Json;
  timeline: Json;
  reactions: Json;
  /** File names in public/models. */
  models: string[];
  /** Language code, then file name without ".json". English is the reference. */
  text: Record<string, TextFiles>;
}

function parseList<T extends z.ZodType>(file: string, schema: T, value: Json, problems: string[]): z.infer<T>[] {
  if (!Array.isArray(value)) {
    problems.push(`${file}: must be a list`);
    return [];
  }
  const good: z.infer<T>[] = [];
  const seen = new Set<string>();
  value.forEach((entry, index) => {
    const id = (entry as { id?: string } | null)?.id ?? `entry ${index + 1}`;
    if (seen.has(id)) problems.push(`${file}: ${id} appears twice`);
    seen.add(id);
    const result = schema.safeParse(entry);
    if (result.success) good.push(result.data);
    else for (const i of result.error.issues) problems.push(`${file}: ${id}: ${i.path.join('.')}: ${i.message}`);
  });
  return good;
}

/** Every path to a piece of text, so two languages can be compared. */
export function textKeys(value: Json, path = ''): string[] {
  if (typeof value === 'string') return [path];
  if (value === null || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([key, child]) => textKeys(child, path ? `${path}.${key}` : key));
}

/** Returns readable problems. An empty list means the content is sound. */
export function checkContent(input: ContentInput): string[] {
  const problems: string[] = [];
  const sources = parseList('data/sources.json', sourceSchema, input.sources, problems);
  const exhibits = parseList('data/exhibits.json', exhibitSchema, input.exhibits, problems);
  const timeline = parseList('data/timeline.json', timelineSchema, input.timeline, problems);
  const reactions = parseList('data/reactions.json', reactionSchema, input.reactions, problems);

  const sourceIds = new Set(sources.map((s) => s.id));
  const needSources = (where: string, ids: string[]) => {
    for (const id of ids) if (!sourceIds.has(id)) problems.push(`${where}: unknown source "${id}"`);
  };

  const en = input.text.en ?? {};
  const enExhibits = (en.exhibits ?? {}) as Record<string, Json>;
  const enReactions = (en.reactions ?? {}) as Record<string, Json>;
  const enTimeline = (en.timeline ?? {}) as Record<string, Json>;
  const ui = (en.ui ?? {}) as { checkNotes?: Record<string, string>; build?: { parts?: Record<string, Json> } };
  const notes = ui.checkNotes ?? {};

  const checkFact = (where: string, fact: Fact) => {
    needSources(where, fact.sourceIds);
    if (fact.status === 'verified' && fact.sourceIds.length === 0) problems.push(`${where}: verified without a source`);
  };
  for (const part of BUILDING_PARTS) {
    const where = `text/en/ui.json: build.parts.${part}`;
    const text = partTextSchema.safeParse(ui.build?.parts?.[part]);
    if (text.success) checkFact(where, text.data);
    else for (const i of text.error.issues) problems.push(`${where}.${i.path.join('.')}: ${i.message}`);
  }

  for (const id of EXHIBIT_IDS)
    if (!exhibits.some((e) => e.id === id)) problems.push(`data/exhibits.json: ${id} is missing`);
  const orders = exhibits.map((e) => e.order);
  if (new Set(orders).size !== orders.length) problems.push('data/exhibits.json: two exhibits share an order');

  for (const e of exhibits) {
    needSources(`data/exhibits.json: ${e.id}`, e.sourceIds);
    if (e.model.kind === 'glb' && !input.models.includes(e.model.file))
      problems.push(`data/exhibits.json: ${e.id}: ${e.model.file} is not in public/models`);
    const text = exhibitTextSchema.safeParse(enExhibits[e.id]);
    if (!text.success) {
      for (const i of text.error.issues)
        problems.push(`text/en/exhibits.json: ${[e.id, ...i.path].join('.')}: ${i.message}`);
      continue;
    }
    for (const { id } of e.details)
      if (!text.data.details[id]) problems.push(`text/en/exhibits.json: ${e.id}.details.${id} is missing`);
    if (text.data.expanded && !(text.data.keywords && text.data.keyIdea))
      problems.push(`text/en/exhibits.json: ${e.id}: expanded text also needs keywords and a key idea`);
    for (const [key, fact] of Object.entries(text.data.expanded ?? {})) {
      if (typeof fact === 'string') continue;
      checkFact(`text/en/exhibits.json: ${e.id}.expanded.${key}`, fact);
    }
  }

  const ids = new Set(timeline.map((t) => t.id));
  for (const t of timeline) {
    if (t.end < t.start) problems.push(`data/timeline.json: ${t.id}: ends before it starts`);
    if (!timelineTextSchema.safeParse(enTimeline[t.id]).success)
      problems.push(`text/en/timeline.json: ${t.id} needs a name and a note`);
    for (const i of t.influences) if (!ids.has(i)) problems.push(`data/timeline.json: ${t.id}: unknown influence "${i}"`);
  }

  for (const r of reactions) {
    const where = `data/reactions.json: ${r.id}`;
    needSources(where, [r.sourceId]);
    if (r.type === 'direct-quote') {
      const link = sources.find((s) => s.id === r.sourceId)?.url;
      if (!r.text || !r.textLanguage) problems.push(`${where}: a direct quote needs its original words and language`);
      if (!r.person || !r.date) problems.push(`${where}: a direct quote needs a person and a date`);
      if (!r.page && !link) problems.push(`${where}: a direct quote needs a page or link`);
      if (r.status === 'verified' && !r.page) problems.push(`${where}: a verified quote needs a page`);
    }
    // The words of a summary, or the teaching note beside a quotation.
    if (!enReactions[r.id]) problems.push(`text/en/reactions.json: ${r.id} is missing`);
    if (r.type === 'translation' && !reactions.some((o) => o.id === r.translationOf && o.type === 'direct-quote'))
      problems.push(`${where}: a translation must point to the original quotation`);
    if (r.status === 'to-be-checked' && !(r.checkNote && notes[r.checkNote]))
      problems.push(`${where}: "to be checked" needs a note that says why`);
  }

  for (const [language, files] of Object.entries(input.text)) {
    if (language === 'en') continue;
    for (const [file, value] of Object.entries(en)) {
      const have = new Set(textKeys(files[file]));
      for (const key of textKeys(value))
        // Status and source ids are not shown as words, but each language keeps them, so they are compared too.
        if (!have.has(key)) problems.push(`text/${language}/${file}.json: ${key} is missing`);
    }
  }
  return problems;
}
