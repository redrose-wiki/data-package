import type { Locale } from './types/shared.js';

/**
 * Public browsing URL of Red Rose Files, the server holding the dumped game data.
 */
export const FILES_SERVER_URL = 'https://files.redrose.wiki';

/**
 * Public URL of the server holding the published Ashley releases.
 */
export const RELEASE_SERVER_URL = 'https://assets.redrose.wiki';

/**
 * Locale codes a localized string in the dumped data can be keyed by.
 *
 * The groups still read from Red Rose Files carry the first five. A group read
 * from an Ashley release carries all twelve.
 */
export const LOCALES: readonly Locale[] = [
  'en',
  'zh',
  'zhtw',
  'ja',
  'ko',
  'de',
  'es',
  'fr',
  'id',
  'pt',
  'ru',
  'th',
];

/**
 * Locale a localized string falls back to when the active one is missing.
 */
export const DEFAULT_LOCALE: Locale = 'en';
