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
