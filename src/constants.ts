import type { Locale } from './types/shared.js';

/**
 * Public browsing URL of Red Rose Files, the server holding the dumped game data.
 */
export const FILES_SERVER_URL = 'https://files.redrose.wiki';

/**
 * Locale codes every localized string in the dumped data is keyed by.
 */
export const LOCALES: readonly Locale[] = ['en', 'zh', 'zhtw', 'ja', 'ko'];

/**
 * Locale a localized string falls back to when the active one is missing.
 */
export const DEFAULT_LOCALE: Locale = 'en';
