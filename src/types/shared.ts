/**
 * Locale codes every localized string in the dumped data is keyed by.
 *
 * Identical to the site locales, so a lookup is a direct key access.
 */
export type Locale = 'en' | 'zh' | 'zhtw' | 'ja' | 'ko';

/**
 * A localized string.
 *
 * Every locale is optional: a handful of entries ship untranslated placeholder
 * text under a single locale. Read one through `localize()` rather than by key.
 */
export type LocalizedText = {
  readonly [L in Locale]?: string;
};

/** A transcoded voice asset, relative to `grouped/`. */
export interface VoiceAsset {
  readonly path: string;
  readonly duration: number;
}

/** Transcoded voice assets keyed by their spoken language. */
export interface VoiceLanguages {
  readonly zh?: VoiceAsset;
  readonly en?: VoiceAsset;
  readonly ja?: VoiceAsset;
  readonly ko?: VoiceAsset;
}

/**
 * An enum value paired with the name it carries in the game tables.
 *
 * Used for rarities, item types, skill types and the like.
 */
export interface NamedValue {
  readonly value: number;
  readonly name: string;
}

/** A point on the world map, in either world or pixel coordinates. */
export interface Vector2 {
  readonly x: number;
  readonly y: number;
}

/** A point in the game world. */
export interface Vector3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** A combat role a character fills, shown as a badge on the roster. */
export interface BattlePosition {
  readonly id: number;
  readonly name: LocalizedText;
  readonly description: LocalizedText;
  readonly icon: string;
}

/** A Character Identity, shared by characters and the motives that suit them. */
export interface Identity {
  readonly id: number;
  readonly name: LocalizedText;
  readonly rich_name: LocalizedText;
  readonly description: LocalizedText;
  readonly icon: string;
  readonly white_icon: string;
}

/** A Reactor attribute reduced to the chrome a summary paints it with. */
export interface ElementSummary {
  readonly id: number;
  readonly name: LocalizedText;
  readonly color: string;
  readonly icon: string;
}

/** A Character Identity reduced to the chrome a summary paints it with. */
export interface IdentitySummary {
  readonly id: number;
  readonly name: LocalizedText;
  readonly icon: string;
}

/**
 * A character or an item reduced to the chrome a cross-reference paints it with.
 */
export interface EntityRef {
  readonly id: number;
  readonly name: LocalizedText;
  readonly rarity: NamedValue;
  readonly icon: string;
}

/**
 * How one attribute is presented: its localized name, glyph and unit.
 */
export interface AttributeLabel {
  readonly name: LocalizedText;
  readonly icon: string;
  readonly percentage: boolean;
}

/** One attribute at a fixed value: a main stat, a set bonus, an Addendum line. */
export interface AttributeValue {
  readonly attribute: string;
  readonly label: AttributeLabel;
  readonly value: number;
}
