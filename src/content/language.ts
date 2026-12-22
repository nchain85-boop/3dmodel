type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** Lays a translation over the English text. Anything not yet translated stays in English. */
export function overlay<T>(english: T, translation: unknown): T {
  const isObject = (v: unknown): v is Record<string, Json> => typeof v === 'object' && v !== null && !Array.isArray(v);
  if (!isObject(english) || !isObject(translation)) return (translation ?? english) as T;
  const result: Record<string, unknown> = { ...english };
  for (const [key, value] of Object.entries(translation)) result[key] = overlay(result[key], value);
  return result as T;
}

/** The language in the address, as in ?lang=zh. */
export const language = new URLSearchParams(globalThis.location?.search).get('lang') === 'zh' ? 'zh' : 'en';
