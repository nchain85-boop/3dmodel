import { expect, it } from 'vitest';
import { exhibits, exhibitText, openableExhibit, ui } from './content.ts';

const open = exhibits.filter((e) => openableExhibit(e.id));

it('has at least one exhibit to open', () => {
  expect(open.map((e) => e.id)).toContain('walmsley-tablecloth');
});

it.each(open.map((e) => e.id))('%s: the summary reads aloud in 30 seconds', (id) => {
  const { name, dateAndPlace, maker, keywords, keyIdea } = exhibitText[id];
  const { panel } = ui;
  const spoken = [name, panel.dateAndPlace, dateAndPlace, panel.maker, maker, panel.keywords, ...keywords!, panel.keyIdea, keyIdea];
  // 150 words a minute.
  expect(spoken.join(' ').split(/\s+/).length).toBeLessThanOrEqual(75);
});
