import { FILES_SERVER_URL } from './constants.js';

const ABSOLUTE_URL = /^https?:\/\//i;

/**
 * Build the public URL of a dumped game asset on Red Rose Files.
 *
 * A value that already is a URL is returned as it is, so a loader can resolve
 * the media of a release with `DataClient.mediaUrl()` and hand it to the same
 * components.
 */
export function assetUrl(path: string): string;
export function assetUrl(path: string | null | undefined): string | undefined;
export function assetUrl(path: string | null | undefined): string | undefined {
  if (!path) return undefined;
  if (ABSOLUTE_URL.test(path)) return path;

  return `${FILES_SERVER_URL}/d/${path.replace(/^\/+/, '')}`;
}

const ELEMENT_ICON = /^(icon_attribute_[a-z]+?)(?:_\d+)?$/i;
const IDENTITY_ICON = /^icon_character_charactertype_\d+$/i;

const ELEMENT_ICON_DIRECTORY = 'UI/Common/Atlas/Icon/Character/CharacterElement';
const IDENTITY_ICON_DIRECTORY = 'UI/Common/Atlas/Icon/Character/CharacterType';

/** A game glyph, and how it has to be painted to stay visible in both themes. */
export interface GameIcon {
  readonly url: string;
  /** Whether the glyph is white on transparency and must be drawn as a mask. */
  readonly isMask: boolean;
}

/**
 * Resolve the icon id of an `<img id=...>` game markup tag.
 */
export function gameIcon(iconId: string): GameIcon | undefined {
  const element = ELEMENT_ICON.exec(iconId);
  if (element) {
    return { url: assetUrl(`${ELEMENT_ICON_DIRECTORY}/${element[1]}.png`), isMask: true };
  }

  if (IDENTITY_ICON.test(iconId)) {
    return { url: assetUrl(`${IDENTITY_ICON_DIRECTORY}/${iconId}.png`), isMask: false };
  }

  return undefined;
}
