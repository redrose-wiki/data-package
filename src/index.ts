export type * from './types/index.js';

export { DEFAULT_LOCALE, FILES_SERVER_URL, LOCALES } from './constants.js';

export { assetUrl, gameIcon } from './asset.js';
export type { GameIcon } from './asset.js';

export {
  formatGameValue,
  localize,
  parseGameText,
  stripGameText,
  substituteValues,
} from './text.js';
export type { GameTextNode } from './text.js';
