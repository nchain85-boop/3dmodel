import { describe, expect, it } from 'vitest';
import { readContent } from '../../scripts/check-content.ts';
import { checkContent } from './check.ts';

type Entry = Record<string, unknown>;
const shipped = () => readContent(process.cwd());
const reaction = (input: ReturnType<typeof shipped>, id: string) =>
  (input.reactions as Entry[]).find((r) => r.id === id)!;

describe('checkContent', () => {
  it('accepts the shipped files', () => {
    expect(checkContent(shipped())).toEqual([]);
  });

  it('names the reaction when its source is removed', () => {
    const input = shipped();
    delete reaction(input, 'ruskin-crystal-palace-1851').sourceId;
    expect(checkContent(input).join()).toMatch(/ruskin-crystal-palace-1851.*source/);
  });

  it('reports a source that does not exist', () => {
    const input = shipped();
    reaction(input, 'pugin-ornament-1841').sourceId = 'nowhere';
    expect(checkContent(input)).toContain('data/reactions.json: pugin-ornament-1841: unknown source "nowhere"');
  });

  it.each(['person', 'date', 'text', 'page'])('reports a verified quote with no %s', (field) => {
    const input = shipped();
    reaction(input, 'ruskin-tool-1853')[field] = null;
    expect(checkContent(input).join()).toMatch(/ruskin-tool-1853.*needs/);
  });

  it('asks why an entry is still to be checked', () => {
    const input = shipped();
    reaction(input, 'jones-construction-1856').checkNote = null;
    expect(checkContent(input).join()).toMatch(/jones-construction-1856.*says why/);
  });

  it('names the file and key missing from a second language', () => {
    const input = shipped();
    input.text.zh = structuredClone(input.text.en!);
    expect(checkContent(input)).toEqual([]);
    delete (input.text.zh.exhibits as Record<string, Entry>)['walmsley-tablecloth']!.name;
    expect(checkContent(input)).toEqual(['text/zh/exhibits.json: walmsley-tablecloth.name is missing']);
  });

  it('asks for a summary when an exhibit has expanded text', () => {
    const input = shipped();
    delete (input.text.en!.exhibits as Record<string, Entry>)['walmsley-tablecloth']!.keyIdea;
    expect(checkContent(input).join()).toMatch(/walmsley-tablecloth.*key idea/);
  });

  it('reports a model file that does not exist', () => {
    const input = shipped();
    (input.exhibits as Entry[])[0]!.model = { kind: 'glb', file: 'hammer.glb' };
    expect(checkContent(input)).toEqual([
      'data/exhibits.json: nasmyth-steam-hammer: hammer.glb is not in public/models',
    ]);
  });

  it('checks the sources of the building parts', () => {
    const input = shipped();
    (input.text.en!.ui as { build: { parts: Record<string, Entry> } }).build.parts.ribs!.sourceIds = ['nowhere'];
    expect(checkContent(input)).toEqual(['text/en/ui.json: build.parts.ribs: unknown source "nowhere"']);
  });

  it('reports a labelled point without words', () => {
    const input = shipped();
    delete ((input.text.en!.exhibits as Record<string, Entry>)['walmsley-tablecloth']!.details as Entry).borders;
    expect(checkContent(input)).toContain('text/en/exhibits.json: walmsley-tablecloth.details.borders is missing');
  });

  it('reports two exhibits with the same place in the route', () => {
    const input = shipped();
    (input.exhibits as Entry[])[1]!.order = 1;
    expect(checkContent(input)).toContain('data/exhibits.json: two exhibits share an order');
  });
});
