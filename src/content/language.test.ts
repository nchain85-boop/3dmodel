import { expect, it } from 'vitest';
import enExhibits from '../text/en/exhibits.json';
import enUi from '../text/en/ui.json';
import zhExhibits from '../text-trial/zh/exhibits.json';
import zhUi from '../text-trial/zh/ui.json';
import { textKeys } from './check.ts';
import { overlay } from './language.ts';

it('keeps English where a translation is missing', () => {
  expect(overlay({ a: 'one', b: { c: 'two', d: 'three' } }, { b: { c: '二' } })).toEqual({ a: 'one', b: { c: '二', d: 'three' } });
});

it('the Chinese trial has no key that English lacks', () => {
  const english = new Set(textKeys({ ui: enUi, exhibits: enExhibits }));
  expect(textKeys({ ui: zhUi, exhibits: zhExhibits }).filter((key) => !english.has(key))).toEqual([]);
});

it('the Chinese trial covers the whole tablecloth', () => {
  const words = (value: unknown) => textKeys(value).filter((key) => !/sourceIds|status/.test(key));
  expect(words(zhExhibits['walmsley-tablecloth'])).toEqual(words(enExhibits['walmsley-tablecloth']));
});
