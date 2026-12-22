import { beforeEach, expect, it } from 'vitest';
import { STOP_IDS } from '../content/schema.ts';
import { useApp } from './store.ts';

beforeEach(() => useApp.setState(useApp.getInitialState()));

it('starts at the overview', () => {
  expect(useApp.getState().stop).toBe('overview');
});

it('keeps only the newest stop when several are chosen quickly', () => {
  for (const id of STOP_IDS.slice(1, 6)) useApp.getState().goTo(id);
  expect(useApp.getState().stop).toBe(STOP_IDS[5]);
});

it('resets the view without leaving the stop', () => {
  useApp.getState().goTo('pugin-armoire');
  useApp.getState().reset();
  expect(useApp.getState()).toMatchObject({ stop: 'pugin-armoire', resetCount: 1 });
});

it('closes the panel at another stop but not at the same one', () => {
  useApp.getState().open('walmsley-tablecloth');
  useApp.getState().goTo('walmsley-tablecloth');
  expect(useApp.getState().panel).toBe('summary');
  useApp.getState().goTo('pugin-armoire');
  expect(useApp.getState().panel).toBe('closed');
});

it('steps back from the expanded view to the summary, then closes', () => {
  useApp.getState().setPanel('expanded');
  for (const expected of ['summary', 'closed', 'closed']) {
    useApp.getState().stepBack();
    expect(useApp.getState().panel).toBe(expected);
  }
});

it.each(['reset', 'stepBack', 'showTimeline'] as const)('puts the hall back together on %s', (action) => {
  useApp.getState().open('overview');
  useApp.getState().setApart(0.7);
  useApp.getState().togglePart('glass');
  expect(useApp.getState().hiddenParts).toEqual(['glass']);
  useApp.getState()[action]();
  expect(useApp.getState()).toMatchObject({ apart: 0, hiddenParts: [] });
});

it('follows the teaching route and stops at both ends', () => {
  useApp.getState().enter('teacher');
  useApp.getState().step(-1);
  const visited = [];
  for (let i = 0; i < 9; i++) {
    const { stop, panel } = useApp.getState();
    visited.push(`${stop} ${panel}`);
    useApp.getState().step(1);
  }
  expect(visited).toEqual([
    'overview closed',
    ...STOP_IDS.slice(1, 7).map((id) => `${id} summary`),
    'reactions summary',
    'reactions summary',
  ]);
});

it('keeps the exhibit open when the mode changes, and hides labels for the teacher', () => {
  useApp.getState().open('pugin-armoire');
  useApp.getState().setPanel('expanded');
  useApp.getState().setMode('teacher');
  expect(useApp.getState()).toMatchObject({ stop: 'pugin-armoire', panel: 'expanded', labels: false });
  useApp.getState().setMode('student');
  expect(useApp.getState()).toMatchObject({ stop: 'pugin-armoire', panel: 'expanded', labels: true });
});
