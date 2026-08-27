import { DEFAULT_LOCALE } from './constants.js';

import type { Locale, LocalizedText } from './types/shared.js';

/** A parsed span of game rich text. */
export type GameTextNode =
  | { kind: 'text'; text: string }
  | { kind: 'icon'; icon: string }
  | { kind: 'gender'; male: string; female: string }
  | { kind: 'style'; style: string; children: GameTextNode[] };

const TAG = /<([^<>]*)>/g;
const IMAGE = /^img\s+id=(.+?)\s*\/?$/;
const GENDER = /^Gender\s+M=(.*?)\s+F=(.*?)$/;
const PLACEHOLDER = /\{(\d+)\}/g;
const QUOTES = /^["']|["']$/g;

/**
 * Pick the string of a localized value for the active locale.
 */
export function localize(text: LocalizedText | null | undefined, locale: string): string {
  if (!text) return '';

  return text[locale as Locale] ?? text[DEFAULT_LOCALE] ?? Object.values(text)[0] ?? '';
}

/**
 * Substitute the `{0}`-style placeholders of a description with its values.
 */
export function substituteValues(text: string, values: readonly string[] = []): string {
  return text.replace(PLACEHOLDER, (match, index: string) => values[Number(index)] ?? match);
}

/**
 * Parse game rich text into nodes a renderer can walk.
 */
export function parseGameText(value: string): GameTextNode[] {
  const root: GameTextNode[] = [];
  const stack: GameTextNode[][] = [root];

  const push = (node: GameTextNode): void => {
    stack.at(-1)!.push(node);
  };

  const pushText = (text: string): void => {
    if (text) push({ kind: 'text', text });
  };

  let cursor = 0;

  for (const match of value.matchAll(TAG)) {
    pushText(value.slice(cursor, match.index));
    cursor = match.index + match[0].length;

    const tag = match[1]!.trim();

    if (tag === '/') {
      if (stack.length > 1) stack.pop();
      continue;
    }

    const image = IMAGE.exec(tag);
    if (image) {
      push({ kind: 'icon', icon: image[1]!.replace(QUOTES, '') });
      if (!tag.endsWith('/')) stack.push(stack.at(-1)!);
      continue;
    }

    const gender = GENDER.exec(tag);
    if (gender) {
      push({ kind: 'gender', male: gender[1]!, female: gender[2]! });
      continue;
    }

    const children: GameTextNode[] = [];
    push({ kind: 'style', style: tag, children });
    stack.push(children);
  }

  pushText(value.slice(cursor));

  return root;
}

/**
 * Reduce game rich text to plain text, for meta tags, search and sorting.
 */
export function stripGameText(value: string): string {
  const flatten = (nodes: readonly GameTextNode[]): string =>
    nodes
      .map((node) => {
        if (node.kind === 'text') return node.text;
        if (node.kind === 'gender') return node.male;
        if (node.kind === 'style') return flatten(node.children);

        return '';
      })
      .join('');

  return flatten(parseGameText(value)).trim();
}

const DIRECTIVE = /%(?:\d+\$)?[-+ 0#]*(\d+)?(?:\.(\d+))?([dfsu%])/g;

const DEFAULT_PRECISION = 6;

/**
 * Fill a printf-style game format string, such as `%.2f%%`, with one value.
 */
export function formatGameValue(format: string, value: string): string {
  return format.replace(
    DIRECTIVE,
    (_match, _width, precision: string | undefined, kind: string) => {
      if (kind === '%') return '%';

      const numeric = Number(value);
      if (kind === 's' || Number.isNaN(numeric)) return value;

      if (kind === 'f') return numeric.toFixed(precision ? Number(precision) : DEFAULT_PRECISION);

      return String(Math.trunc(numeric));
    },
  );
}
