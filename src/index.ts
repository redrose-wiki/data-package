export type * from './types/index.js';

export { DEFAULT_LOCALE, FILES_SERVER_URL, LOCALES, RELEASE_SERVER_URL } from './constants.js';

export { assetUrl, gameIcon } from './asset.js';
export type { GameIcon } from './asset.js';

export {
  formatGameValue,
  localize,
  localizeRich,
  localizeSeries,
  parseGameText,
  plainText,
  stripGameText,
  substituteValues,
} from './text.js';
export type { GameTextNode, PlainTextOptions } from './text.js';
