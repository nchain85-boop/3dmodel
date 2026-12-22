import { expect, it } from 'vitest';
import { STOP_IDS } from '../content/schema.ts';
import { fromHash, toHash } from './route.ts';

it.each(STOP_IDS)('%s keeps its place in an address', (stop) => {
  const place = { screen: 'hall', mode: 'teacher', stop, panel: 'closed' } as const;
  expect(fromHash(toHash(place))).toEqual(place);
});

it('opens an exhibit panel from its address', () => {
  const start = '#/great-exhibition/student/pugin-armoire';
  expect(fromHash(`${start}/read`)).toMatchObject({ stop: 'pugin-armoire', panel: 'summary' });
  expect(fromHash(`${start}/more`)).toMatchObject({ stop: 'pugin-armoire', panel: 'expanded' });
});

it('has an address for the sources', () => {
  expect(toHash(fromHash('#/sources'))).toBe('#/sources');
});

it('opens only panels that exist', () => {
  expect(fromHash('#/great-exhibition/student/overview/read').panel).toBe('summary');
  expect(fromHash('#/great-exhibition/student/overview/more').panel).toBe('closed');
  expect(fromHash('#/great-exhibition/student/reactions/read').panel).toBe('summary');
});

it.each(['', '#/', '#/nowhere', '#/great-exhibition/student/unknown', '#/great-exhibition/student/'])(
  'shows the timeline for "%s"',
  (hash) => expect(fromHash(hash).screen).toBe('timeline'),
);
