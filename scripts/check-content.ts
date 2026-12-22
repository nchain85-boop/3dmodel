import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkContent, type ContentInput, type TextFiles } from '../src/content/check.ts';

const readJson = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));

export function readContent(root: string): ContentInput {
  const data = (name: string) => readJson(join(root, 'src/data', `${name}.json`));
  const textRoot = join(root, 'src/text');
  const text: Record<string, TextFiles> = {};
  for (const language of readdirSync(textRoot)) {
    text[language] = {};
    for (const file of readdirSync(join(textRoot, language)))
      text[language][file.replace(/\.json$/, '')] = readJson(join(textRoot, language, file));
  }
  const models = join(root, 'public/models');
  return {
    sources: data('sources'),
    exhibits: data('exhibits'),
    timeline: data('timeline'),
    reactions: data('reactions'),
    models: existsSync(models) ? readdirSync(models) : [],
    text,
  };
}

if (import.meta.main) {
  const problems = checkContent(readContent(join(import.meta.dirname, '..')));
  if (problems.length > 0) {
    console.error(`Content check failed with ${problems.length} problem(s):\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
  console.log('Content check passed.');
}
