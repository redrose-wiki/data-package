/**
 * Locale codes a localized string in the dumped data can be keyed by.
 *
 * The groups still read from Red Rose Files carry the first five. A group read
 * from an Ashley release carries all twelve.
 */
export type Locale =
  'en' | 'zh' | 'zhtw' | 'ja' | 'ko' | 'de' | 'es' | 'fr' | 'id' | 'pt' | 'ru' | 'th';

/**
 * A localized string.
 *
 * Every locale is optional: a handful of entries ship untranslated placeholder
 * text under a single locale. Read one through `localize()` rather than by key.
 */
export type LocalizedText = {
  readonly [L in Locale]?: string;
};

/**
 * An exported image of an Ashley release.
 *
 * `file` is relative to the release root. Turn it into a URL with
 * `DataClient.mediaUrl()`.
 */
export interface GameImage {
  readonly file: string;
  readonly width: number;
  readonly height: number;
}

/**
 * An exported movie of an Ashley release, a silent WebM file.
 *
 * `file` is relative to the release root. Turn it into a URL with
 * `DataClient.mediaUrl()`.
 */
export interface GameVideo {
  readonly file: string;
  readonly width: number;
  readonly height: number;
  /** Length in seconds. */
  readonly duration: number;
}

/** Styled text, such as `<S_White22_0.3>...</>` in the game's markup. */
export interface TextStyle {
  readonly type: 'style';
  /** Name of the game's text style. */
  readonly name: string;
  readonly content: RichText;
}

/** An inline image, such as a Reactor glyph or a currency icon. */
export interface TextImage {
  readonly type: 'image';
  /** Name the markup refers to the image by. */
  readonly name: string;
  readonly glyph: TextGlyph;
}

/** How an inline image is drawn. */
export interface TextGlyph {
  readonly image: GameImage;
  /** Size the game draws the image at, in its own layout units. */
  readonly width: number;
  readonly height: number;
  /** Tint as `#RRGGBB`, or `null` when the image keeps its own colors. */
  readonly color: string | null;
}

/** Text that depends on the gender of the player or of the second protagonist. */
export interface TextGender {
  readonly type: 'gender';
  readonly of: 'player' | 'secondPlayer';
  readonly male: RichText | null;
  readonly female: RichText | null;
  readonly neuter: RichText | null;
}

/** A value the game fills in at runtime, such as the name the player chose. */
export interface TextInput {
  readonly type: 'input';
  readonly name: string;
}

/** The key bound to an action, drawn as an image in the running text. */
export interface TextKey {
  readonly type: 'key';
  /** Name of the game's action, such as `Dodge`. */
  readonly action: string;
  /**
   * Name of the key the game ships as the default, such as `LeftShift`, or
   * `null` on a phone, whose bindings the PC client does not hold.
   */
  readonly name: string | null;
  readonly glyph: TextGlyph | null;
}

/** A link to a page outside the game. */
export interface TextLink {
  readonly type: 'link';
  readonly url: string;
  readonly content: RichText;
}

/** A term the game explains in a popup. */
export interface TextAnnotation {
  readonly type: 'annotation';
  /** Id of the explanation, see `fetchAnnotations()`. */
  readonly id: number;
  readonly content: RichText;
}

/**
 * A value of the running Wanted Poster game.
 *
 * The game prints 0 when there is none, for example in its catalogs.
 */
export interface TextBlackboard {
  readonly type: 'blackboard';
  /** Team slot of the character whose value it is. */
  readonly slot: number;
  /** Name of the value. */
  readonly name: string;
}

/** One span of resolved game text: plain text or a structured token. */
export type TextToken =
  | string
  | TextStyle
  | TextImage
  | TextGender
  | TextInput
  | TextKey
  | TextLink
  | TextAnnotation
  | TextBlackboard;

/** Resolved game text. Read it through `plainText()` or render its tokens. */
export type RichText = readonly TextToken[];

/**
 * Localized game text that can carry markup.
 *
 * Read one through `localizeRich()` rather than by key.
 */
export type LocalizedRichText = {
  readonly [L in Locale]?: RichText;
};

/**
 * A localized list of plain strings, one per step, such as a skill value per level.
 *
 * Read one through `localizeSeries()` rather than by key.
 */
export type LocalizedSeries = {
  readonly [L in Locale]?: readonly string[];
};

/** A button that opens a page outside the game. */
export interface LabelledLink {
  readonly title: string;
  readonly url: string;
}

/** The links of a localized text. A language can link to a page of its own. */
export type LocalizedLinks = {
  readonly [L in Locale]?: readonly LabelledLink[];
};

/** One exported recording, relative to the release root. */
export interface VoiceClip {
  readonly file: string;
  /** Length in seconds. */
  readonly duration: number;
}

/**
 * The recording of a voice line in one language.
 *
 * `file` plays while the game has no player gender. A variant is present only
 * when that gender selects another recording.
 */
export interface VoiceTake extends VoiceClip {
  readonly femalePlayer?: VoiceClip;
  readonly malePlayer?: VoiceClip;
}

/** Recordings keyed by their spoken language. */
export interface VoiceLanguages {
  readonly zh?: VoiceTake;
  readonly en?: VoiceTake;
  readonly ja?: VoiceTake;
  readonly ko?: VoiceTake;
}

/** The recording of a dialogue line in one language. */
export interface DialogueRecording {
  /** Null for a language whose dialogue is not exported. */
  readonly file: string | null;
  /** Length in seconds. */
  readonly duration: number;
}

/** Recordings of a dialogue line, keyed by their spoken language. */
export interface DialogueVoices {
  readonly zh?: DialogueRecording;
  readonly en?: DialogueRecording;
  readonly ja?: DialogueRecording;
  readonly ko?: DialogueRecording;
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

/** An enum value the installed game can hold without naming it. */
export interface OpenNamedValue {
  readonly value: number;
  readonly name: string | null;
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
