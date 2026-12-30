import { LOCALES } from '../../src/constants.js';

/**
 * Location of the local sp-dumper output, mirroring the file server.
 *
 * Set by `--data <dir>` or the `SP_DUMPER_OUTPUT` environment variable.
 */
export const DEFAULT_DATA_DIR = process.env.SP_DUMPER_OUTPUT;

/**
 * Location of the `data/` directory of a local Ashley run.
 *
 * Set by `--release <dir>` or the `ASHLEY_RELEASE` environment variable.
 */
export const DEFAULT_RELEASE_DIR = process.env.ASHLEY_RELEASE;

/**
 * Where a target is read from.
 *
 * - `legacy` - the sp-dumper output behind Red Rose Files.
 * - `release` - an Ashley release, whose documents hold resolved text, exported
 *   images and camelCase names.
 */
export type Scope = 'legacy' | 'release';

/** Which kinds of value a property was observed to hold. */
export interface ValueKinds {
  strings: boolean;
  numbers: boolean;
  arrays: boolean;
  objects: boolean;
}

/**
 * Directory under the dump root holding the grouped configs.
 */
export const GROUPED_ROOT = 'grouped';

/**
 * Directory the generated type modules are written to.
 */
export const TYPES_DIR = 'src/types';

/**
 * Module holding the hand-written types the generated ones refer to.
 */
export const SHARED_MODULE = 'shared';

/**
 * File the generated data client is written to.
 */
export const CLIENT_FILE = 'src/data.ts';

/**
 * A shape hand-written in `src/types/shared.ts` instead of generated.
 *
 * Matched either by exact signature - the sorted property names joined with
 * commas - or by a predicate, for shapes whose keys vary between records.
 */
export interface SharedType {
  name: string;
  /** Scope the shape is matched in. Both when left out. */
  scope?: Scope;
  signature?: string;
  /**
   * @param keys Property names of the objects at one path.
   * @param kinds What each of those properties was observed to hold.
   * @param path Where the objects occur, such as `.skills[].details[].values`.
   */
  match?: (
    keys: readonly string[],
    kinds: ReadonlyMap<string, ValueKinds>,
    path: string,
  ) => boolean;
}

const LOCALE_KEYS: readonly string[] = LOCALES;

/** Locales of the sp-dumper output. `id` is a property name there, not Indonesian. */
const LEGACY_LOCALE_KEYS: readonly string[] = ['en', 'zh', 'zhtw', 'ja', 'ko'];
const VOICE_LANGUAGE_KEYS: readonly string[] = ['zh', 'en', 'ja', 'ko'];

/**
 * Release paths whose localized arrays hold one plain string per step and not
 * the tokens of one text.
 */
const SERIES_PATHS: readonly string[] = ['.skills[].details[].values'];

/** Release paths whose localized arrays hold the links of one text. */
const LINK_PATHS: readonly string[] = ['.links'];

const isLocaleMap = (keys: readonly string[]): boolean =>
  keys.length > 0 && keys.every((key) => LOCALE_KEYS.includes(key));

const every = (
  kinds: ReadonlyMap<string, ValueKinds>,
  test: (value: ValueKinds) => boolean,
): boolean => [...kinds.values()].every(test);

const onlyStrings = (value: ValueKinds): boolean =>
  value.strings && !value.arrays && !value.objects && !value.numbers;
const onlyArrays = (value: ValueKinds): boolean =>
  value.arrays && !value.strings && !value.objects && !value.numbers;
const onlyObjects = (value: ValueKinds): boolean =>
  value.objects && !value.strings && !value.arrays && !value.numbers;

/**
 * Hand-written shapes, tried in order.
 *
 * A release shape never matches a legacy one of the same signature, because the
 * same property names hold other values there: an icon is a path on Red Rose
 * Files and an exported image in a release.
 */
export const SHARED_TYPES: readonly SharedType[] = [
  {
    name: 'LocalizedText',
    scope: 'legacy',
    match: (keys) => keys.length > 0 && keys.every((key) => LEGACY_LOCALE_KEYS.includes(key)),
  },
  { name: 'Identity', scope: 'legacy', signature: 'description,icon,id,name,rich_name,white_icon' },
  { name: 'ElementSummary', scope: 'legacy', signature: 'color,icon,id,name' },
  { name: 'IdentitySummary', scope: 'legacy', signature: 'icon,id,name' },
  { name: 'EntityRef', scope: 'legacy', signature: 'icon,id,name,rarity' },
  { name: 'AttributeLabel', scope: 'legacy', signature: 'icon,name,percentage' },
  { name: 'AttributeValue', scope: 'legacy', signature: 'attribute,label,value' },
  {
    name: 'DialogueVoices',
    scope: 'release',
    match: (keys, kinds, path) =>
      keys.length > 0 &&
      keys.every((key) => VOICE_LANGUAGE_KEYS.includes(key)) &&
      every(kinds, onlyObjects) &&
      path.endsWith('.voice.languages'),
  },
  {
    name: 'VoiceLanguages',
    scope: 'release',
    match: (keys, kinds) =>
      keys.length > 0 &&
      keys.every((key) => VOICE_LANGUAGE_KEYS.includes(key)) &&
      every(kinds, onlyObjects),
  },
  {
    name: 'LocalizedSeries',
    scope: 'release',
    match: (keys, kinds, path) =>
      isLocaleMap(keys) &&
      every(kinds, onlyArrays) &&
      SERIES_PATHS.some((suffix) => path.endsWith(suffix)),
  },
  {
    name: 'LocalizedLinks',
    scope: 'release',
    match: (keys, kinds, path) =>
      isLocaleMap(keys) &&
      every(kinds, onlyArrays) &&
      LINK_PATHS.some((suffix) => path.endsWith(suffix)),
  },
  {
    name: 'LocalizedRichText',
    scope: 'release',
    match: (keys, kinds) => isLocaleMap(keys) && every(kinds, onlyArrays),
  },
  {
    name: 'LocalizedText',
    scope: 'release',
    match: (keys, kinds) => isLocaleMap(keys) && every(kinds, onlyStrings),
  },
  {
    name: 'TextToken',
    scope: 'release',
    match: (keys, _kinds, path) => path === '{}[]' && keys.includes('type'),
  },
  { name: 'GameImage', scope: 'release', signature: 'file,height,width' },
  { name: 'GameVideo', scope: 'release', signature: 'duration,file,height,width' },
  { name: 'NamedValue', signature: 'name,value' },
  { name: 'Vector2', signature: 'x,y' },
  { name: 'Vector3', signature: 'x,y,z' },
];

/**
 * How a target is laid out on the file server.
 *
 * - `entities` - a group directory holding one `<id>.json` per entity.
 * - `list` - a single file holding an array of records.
 * - `object` - a single file holding one record.
 * - `variants` - a directory of same-purpose array files, one per named variant.
 */
export type TargetKind = 'entities' | 'list' | 'object' | 'variants';

interface BaseTarget {
  kind: TargetKind;
  /** Where the target is read from. Legacy when left out. */
  scope?: Scope;
  /** Path under {@link GROUPED_ROOT}. */
  path: string;
  /** Type module the target's types are emitted into. */
  module: string;
  /** Name of the generated client method. */
  method: string;
  /** First line of the client method's doc comment. */
  doc: string;
  /**
   * Paths of properties left out of the generated types.
   *
   * `.foo` is a property of a record, `.foo[].bar` a property of its elements.
   */
  omit?: readonly string[];
}

export interface EntitiesTarget extends BaseTarget {
  kind: 'entities';
  typeName: string;
  /** Set when entities have names and not numbers. `exclude` lists the files that are no entity. */
  named?: { exclude: readonly string[]; by?: 'locale' };
  /** Paths whose objects are keyed by dynamic names, as in {@link ObjectTarget}. */
  dictionaries?: readonly string[];
}

export interface ListTarget extends BaseTarget {
  kind: 'list';
  /** Name of the array's element type. */
  typeName: string;
}

export interface ObjectTarget extends BaseTarget {
  kind: 'object';
  typeName: string;
  /**
   * Paths whose objects are keyed by dynamic names, emitted as records.
   *
   * `''` is the root of the file, `.foo` a property, `[]` an array element and
   * `{}` the value of an enclosing record.
   */
  dictionaries?: readonly string[];
}

export interface VariantsTarget extends BaseTarget {
  kind: 'variants';
  /** Suffix appended to each variant's PascalCase name. */
  suffix: string;
  /** Name of the union of variant names. */
  unionName: string;
  /** Name of the interface mapping every variant name to its array type. */
  mapName: string;
  /** Files in the directory that are not variants. */
  exclude?: readonly string[];
}

export type Target = EntitiesTarget | ListTarget | ObjectTarget | VariantsTarget;

/**
 * Every config the website reads, in emission order.
 *
 * Groups join the list as the sections that need them are built.
 */
export const TARGETS: readonly Target[] = [
  {
    kind: 'entities',
    scope: 'release',
    path: 'characters',
    module: 'character',
    typeName: 'Character',
    method: 'fetchCharacter',
    doc: 'Fetch one character, with skills, talents, ascension, level curve, affinity and skins.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'characters/index.json',
    module: 'character',
    typeName: 'CharacterSummary',
    method: 'fetchCharacterIndex',
    doc: 'Fetch the character summaries, everything the list page needs.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'characters/battlePositions.json',
    module: 'character',
    typeName: 'BattlePosition',
    method: 'fetchBattlePositions',
    doc: 'Fetch every combat style, with its icon and description.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'characters/elements.json',
    module: 'character',
    typeName: 'Element',
    method: 'fetchElements',
    doc: 'Fetch every Reactor attribute, with its color, icons and description.',
  },
  {
    kind: 'object',
    scope: 'release',
    path: 'characters/links.json',
    module: 'character',
    typeName: 'CharacterLinks',
    method: 'fetchCharacterLinks',
    dictionaries: ['.byDefaultSkin', '.byElement', '.byBattlePosition'],
    doc: 'Fetch the protagonist pair and the character ids by default skin, Reactor and combat style.',
  },
  {
    kind: 'object',
    scope: 'release',
    path: 'characters/progression.json',
    module: 'character',
    typeName: 'CharacterProgression',
    method: 'fetchCharacterProgression',
    dictionaries: ['.maxLevels', '.costs'],
    doc: 'Fetch the level cap per ascension, the stat scale of every level state and the level costs per rarity.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'items',
    module: 'item',
    typeName: 'Item',
    method: 'fetchItem',
    doc: 'Fetch one item, with its descriptions, effect, sources and everything that needs it.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'items/index.json',
    module: 'item',
    typeName: 'ItemSummary',
    method: 'fetchItemIndex',
    doc: 'Fetch the item catalog summaries.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'items/types.json',
    module: 'item',
    typeName: 'ItemType',
    method: 'fetchItemTypes',
    doc: 'Fetch every show type of an item, with the label its tooltip carries.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'food',
    module: 'food',
    typeName: 'Food',
    method: 'fetchFood',
    doc: 'Fetch one food item: the document of the item, under the food it is.',
    omit: ['.choices', '.gift', '.variants', '.uses.characters', '.uses.motives'],
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'food/index.json',
    module: 'food',
    typeName: 'FoodSummary',
    method: 'fetchFoodIndex',
    doc: 'Fetch the complete food catalog with descriptions, effects and sources.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'motives',
    module: 'motive',
    typeName: 'Motive',
    method: 'fetchMotive',
    dictionaries: ['.effects[].subAttributes'],
    doc: 'Fetch one motive, with its effect per tier, level curve and ascension costs.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'motives/index.json',
    module: 'motive',
    typeName: 'MotiveSummary',
    method: 'fetchMotiveIndex',
    doc: 'Fetch the motive summaries.',
  },
  {
    kind: 'object',
    scope: 'release',
    path: 'motives/progression.json',
    module: 'motive',
    typeName: 'MotiveProgression',
    method: 'fetchMotiveProgression',
    dictionaries: ['.maxLevels'],
    doc: 'Fetch the level cap per ascension and the stat scale of every level state.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'equipment',
    module: 'equipment',
    typeName: 'Equipment',
    method: 'fetchEquipment',
    doc: 'Fetch one piece of the older gear system, which no item of the game grants.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'equipment/index.json',
    module: 'equipment',
    typeName: 'EquipmentSummary',
    method: 'fetchEquipmentIndex',
    doc: 'Fetch the summaries of the older gear system.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'main_equipment',
    module: 'epiphany',
    typeName: 'Epiphany',
    method: 'fetchEpiphany',
    doc: 'Fetch one copy of an Epiphany, with its effect, attributes, story and Addendum lore.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'main_equipment/index.json',
    module: 'epiphany',
    typeName: 'EpiphanySummary',
    method: 'fetchEpiphanyIndex',
    doc: 'Fetch every copy of every Epiphany. `copies` ties the rarities of one title together.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'main_equipment/addendums.json',
    module: 'epiphany',
    typeName: 'Addendum',
    method: 'fetchAddendums',
    doc: 'Fetch every Addendum definition, shared by all Epiphanies.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'sub_equipment',
    module: 'implement',
    typeName: 'Implement',
    method: 'fetchImplement',
    doc: 'Fetch one Implement copy, with its stats at that rarity and level, story and salvage.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'sub_equipment/index.json',
    module: 'implement',
    typeName: 'ImplementSummary',
    method: 'fetchImplementIndex',
    doc: 'Fetch every Implement copy: 16 sets x 4 slots x 5 rarities x 4 levels.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'sub_equipment/attributeGroups.json',
    module: 'implement',
    typeName: 'ImplementAttributeGroup',
    method: 'fetchImplementAttributeGroups',
    doc: 'Fetch the stat template of every set, slot and rarity, before level scaling.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'sub_equipment/attributeScales.json',
    module: 'implement',
    typeName: 'ImplementAttributeScale',
    method: 'fetchImplementAttributeScales',
    doc: 'Fetch the permyriad scale of every rarity and level a copy exists at.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'equipment_suits',
    module: 'implement',
    typeName: 'ImplementSet',
    method: 'fetchImplementSet',
    doc: 'Fetch one Implement set, with its Set Effect, story and four pieces.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'equipment_suits/index.json',
    module: 'implement',
    typeName: 'ImplementSetSummary',
    method: 'fetchImplementSetIndex',
    doc: 'Fetch the 16 Implement sets with the piece of each slot and its copies.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'gems',
    module: 'catalyst',
    typeName: 'Catalyst',
    method: 'fetchCatalyst',
    doc: 'Fetch one Catalyst, with its effect, Reactor attribute and recommended characters.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'gems/index.json',
    module: 'catalyst',
    typeName: 'CatalystSummary',
    method: 'fetchCatalystIndex',
    doc: 'Fetch the Catalyst summaries.',
  },
  {
    kind: 'object',
    scope: 'release',
    path: 'gems/config.json',
    module: 'catalyst',
    typeName: 'CatalystConfig',
    method: 'fetchCatalystConfig',
    doc: 'Fetch the Reactor Power economy: slot costs and the limit per Crisis Level.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'gems/recommendations.json',
    module: 'catalyst',
    typeName: 'CatalystRecommendation',
    method: 'fetchCatalystRecommendations',
    doc: "Fetch the game's own Quick Equip picks, per character.",
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'silver_creatures',
    module: 'silvercraft',
    typeName: 'Silvercraft',
    method: 'fetchSilvercraft',
    doc: 'Fetch one Silvercraft, with its skill, its level per Crisis Level and the items that grant it.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'silver_creatures/index.json',
    module: 'silvercraft',
    typeName: 'SilvercraftSummary',
    method: 'fetchSilvercraftIndex',
    doc: 'Fetch the Silvercraft summaries, everything the catalog filters on.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'silver_creatures/attributes.json',
    module: 'silvercraft',
    typeName: 'SilvercraftAttribute',
    method: 'fetchSilvercraftAttributes',
    doc: "Fetch the attributes a Silvercraft is shown with, in the panel's own order.",
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'silver_creatures/attributeLadder.json',
    module: 'silvercraft',
    typeName: 'SilvercraftLadderStep',
    method: 'fetchSilvercraftLadder',
    doc: 'Fetch the attributes of every rarity and level, the same for all Silvercrafts.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'achievements',
    module: 'achievement',
    typeName: 'Achievement',
    method: 'fetchAchievement',
    doc: 'Fetch one achievement, with its condition, reward, group and category.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'achievements/index.json',
    module: 'achievement',
    typeName: 'AchievementSummary',
    method: 'fetchAchievementIndex',
    doc: 'Fetch every achievement: name, description, medal, visibility and reward.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'achievements/groups.json',
    module: 'achievement',
    typeName: 'AchievementGroup',
    method: 'fetchAchievementGroups',
    doc: 'Fetch the achievement groups in the order of the game, each with its tab and its achievements.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'recipes',
    module: 'recipe',
    typeName: 'Recipe',
    method: 'fetchRecipe',
    doc: 'Fetch one crafting recipe, with its result, ingredients and manuals as items.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'recipes/index.json',
    module: 'recipe',
    typeName: 'RecipeSummary',
    method: 'fetchRecipeIndex',
    doc: 'Fetch every crafting recipe: its result, ingredient item ids and cost.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'recipes/types.json',
    module: 'recipe',
    typeName: 'RecipeType',
    method: 'fetchRecipeTypes',
    doc: "Fetch the game's own crafting tabs, with their names and icons.",
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'guides',
    module: 'guide',
    typeName: 'Guide',
    method: 'fetchGuide',
    doc: 'Fetch one tutorial, with the texts and the picture or movie of its pages.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'guides/index.json',
    module: 'guide',
    typeName: 'GuideSummary',
    method: 'fetchGuideIndex',
    doc: 'Fetch every tutorial: its title, page count and handbook category.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'guides/categories.json',
    module: 'guide',
    typeName: 'GuideCategory',
    method: 'fetchGuideCategories',
    doc: 'Fetch the tabs of the handbook, each with its tutorials in order.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'guides/features.json',
    module: 'guide',
    typeName: 'Feature',
    method: 'fetchFeatures',
    doc: "Fetch the game's own rules panels, keyed by feature.",
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'guides/loadingTips.json',
    module: 'guide',
    typeName: 'LoadingTip',
    method: 'fetchLoadingTips',
    doc: 'Fetch the tips the game shows on its loading screens.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'monsters',
    module: 'monster',
    typeName: 'Monster',
    method: 'fetchMonster',
    doc: 'Fetch one monster, with its description, tiers and where it can be exposed.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'monsters/index.json',
    module: 'monster',
    typeName: 'MonsterSummary',
    method: 'fetchMonsterIndex',
    doc: 'Fetch every monster: its name, portrait and tiers.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'monsters/exposures.json',
    module: 'monster',
    typeName: 'Exposure',
    method: 'fetchExposures',
    doc: 'Fetch the Expose targets: organization, danger, personalities, members and bounty.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'monsters/encounters.json',
    module: 'monster',
    typeName: 'Encounter',
    method: 'fetchEncounters',
    doc: 'Fetch the battles an Expose target starts, with their enemies and rewards.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'monsters/tiers.json',
    module: 'monster',
    typeName: 'MonsterTier',
    method: 'fetchMonsterTiers',
    doc: 'Fetch the tier of every monster type.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'attributes',
    module: 'attribute',
    typeName: 'Attribute',
    method: 'fetchAttribute',
    doc: 'Fetch one attribute, with its label, icon, limits, modifiers and panel placement.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'attributes/index.json',
    module: 'attribute',
    typeName: 'AttributeSummary',
    method: 'fetchAttributeIndex',
    doc: 'Fetch the attribute summaries: engine name, label, icon and scaling.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'attributes/panels.json',
    module: 'attribute',
    typeName: 'AttributePanel',
    method: 'fetchAttributePanels',
    doc: 'Fetch the stat panels of the game, with the attributes each one lists in group and order.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'unlock_conditions',
    module: 'unlock',
    typeName: 'UnlockCondition',
    method: 'fetchUnlockCondition',
    doc: 'Fetch one unlock condition, with its descriptions and the events that meet it.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'unlock_conditions/index.json',
    module: 'unlock',
    typeName: 'UnlockConditionSummary',
    method: 'fetchUnlockConditionIndex',
    doc: 'Fetch the unlock condition summaries: how the events combine and the locked text.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'unlock_conditions/features.json',
    module: 'unlock',
    typeName: 'UnlockFeature',
    method: 'fetchUnlockFeatures',
    doc: 'Fetch the systems and abilities that unlock with progress, with the events each one needs.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'unlock_conditions/events.json',
    module: 'unlock',
    typeName: 'UnlockEvent',
    method: 'fetchUnlockEvents',
    doc: 'Fetch the progress events, with the conditions that use each one.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'buffs',
    module: 'buff',
    typeName: 'Buff',
    method: 'fetchBuff',
    doc: 'Fetch one entry of the buff bar, with its icon and the buffs that show it.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'buffs/index.json',
    module: 'buff',
    typeName: 'BuffSummary',
    method: 'fetchBuffIndex',
    doc: 'Fetch the buff bar entries: icon, colour and the buffs that show each one.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'buffs/annotations.json',
    module: 'buff',
    typeName: 'Annotation',
    method: 'fetchAnnotations',
    doc: 'Fetch the terms the game explains in a popup.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'buffs/elementAbnormalities.json',
    module: 'buff',
    typeName: 'ElementAbnormality',
    method: 'fetchElementAbnormalities',
    doc: 'Fetch the Resonance effect of every Reactor attribute, with the terms it refers to.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'affixes',
    module: 'affix',
    typeName: 'Affix',
    method: 'fetchAffix',
    doc: 'Fetch one affix, with the trigger, conditions and behaviours of its atoms.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'affixes/index.json',
    module: 'affix',
    typeName: 'AffixSummary',
    method: 'fetchAffixIndex',
    doc: 'Fetch the affix summaries.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'affixes/actions.json',
    module: 'affix',
    typeName: 'AffixAction',
    method: 'fetchAffixActions',
    doc: 'Fetch the names of the action codes that affix expressions use.',
  },
  {
    kind: 'object',
    scope: 'release',
    path: 'map/world.json',
    module: 'map',
    typeName: 'WorldMap',
    method: 'fetchWorldMap',
    doc: 'Fetch the world map: projection, preview, tiles and regions.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'map/markers/index.json',
    module: 'map',
    typeName: 'MarkerLayerSummary',
    method: 'fetchMarkerLayers',
    doc: 'Fetch the marker layers with their counts.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'map/battlefieldRewards.json',
    module: 'map',
    typeName: 'BattlefieldRewardGroup',
    method: 'fetchBattlefieldRewards',
    doc: 'Fetch what each battlefield reward group shows, by Crisis Level.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'map/battlefields.json',
    module: 'map',
    typeName: 'Battlefield',
    method: 'fetchBattlefields',
    doc: 'Fetch the battles of the patrols, with every enemy they place.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'map/randomDrops.json',
    module: 'map',
    typeName: 'RandomDrop',
    method: 'fetchRandomDrops',
    doc: 'Fetch what a chest can hold, by group and weight.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'map/quests.json',
    module: 'map',
    typeName: 'MapQuest',
    method: 'fetchMapQuests',
    doc: 'Fetch the names of the quests that place something on the map.',
  },
  {
    kind: 'variants',
    scope: 'release',
    path: 'map/markers',
    module: 'map',
    suffix: 'Marker',
    unionName: 'MarkerLayerName',
    mapName: 'MarkerLayers',
    method: 'fetchMarkers',
    exclude: ['index.json'],
    doc: 'Fetch every marker of one layer.',
  },
  {
    kind: 'object',
    path: 'enums.json',
    module: 'enums',
    typeName: 'Enums',
    method: 'fetchEnums',
    dictionaries: ['', '{}'],
    doc: 'Fetch every game enum, keyed by enum name then member name.',
  },
  {
    kind: 'object',
    path: 'meta.json',
    module: 'meta',
    typeName: 'Meta',
    method: 'fetchMeta',
    doc: 'Fetch the dump metadata: languages, string counts and group sizes.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'collectibles',
    module: 'collectible',
    typeName: 'Collectible',
    method: 'fetchCollectible',
    doc: 'Fetch one collectible template, with its drops, claim cost, refresh and areas.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'collectibles/index.json',
    module: 'collectible',
    typeName: 'CollectibleSummary',
    method: 'fetchCollectibleIndex',
    doc: 'Fetch every collectible template: kind, icon, drops and number of placements.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'collectibles/areas.json',
    module: 'collectible',
    typeName: 'CollectibleArea',
    method: 'fetchCollectibleAreas',
    doc: 'Fetch the resource areas, with their place on the map and what grows there.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'world',
    module: 'world',
    typeName: 'WorldZone',
    method: 'fetchWorldZone',
    doc: 'Fetch one zone, with its regions and their districts.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'world/index.json',
    module: 'world',
    typeName: 'WorldZoneSummary',
    method: 'fetchWorldZoneIndex',
    doc: 'Fetch every zone with the world it belongs to.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'world/worlds.json',
    module: 'world',
    typeName: 'World',
    method: 'fetchWorlds',
    doc: 'Fetch every world with its host world and zones.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'world/levels.json',
    module: 'world',
    typeName: 'WorldLevel',
    method: 'fetchWorldLevels',
    doc: 'Fetch every level the game can load, with its module, spawn point and music.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'world/indoors.json',
    module: 'world',
    typeName: 'IndoorMap',
    method: 'fetchIndoorMaps',
    doc: 'Fetch the indoor maps, with the pictures of their floors.',
  },
  {
    kind: 'object',
    scope: 'release',
    path: 'world/ambience.json',
    module: 'world',
    typeName: 'WorldAmbience',
    method: 'fetchWorldAmbience',
    doc: 'Fetch the periods of the day, the weathers and the texts shown for them.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'npcs',
    module: 'npc',
    typeName: 'Npc',
    method: 'fetchNpc',
    doc: 'Fetch one NPC label, with its names, icons and placements.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'npcs/index.json',
    module: 'npc',
    typeName: 'NpcSummary',
    method: 'fetchNpcIndex',
    doc: 'Fetch every NPC label: name, icon and number of placements.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'npcs/conversation.json',
    module: 'npc',
    typeName: 'NpcConversation',
    method: 'fetchNpcConversations',
    doc: 'Fetch what NPCs do when spoken to, and what their speech bubbles say.',
  },
  {
    kind: 'object',
    scope: 'release',
    path: 'npcs/traits.json',
    module: 'npc',
    typeName: 'NpcTraits',
    method: 'fetchNpcTraits',
    doc: 'Fetch the careers, descriptions and remarks an observed passer-by can have.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'dungeons',
    module: 'dungeon',
    typeName: 'Dungeon',
    method: 'fetchDungeon',
    doc: 'Fetch one dungeon, with its battles, enemies, rewards and unlock condition.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'dungeons/index.json',
    module: 'dungeon',
    typeName: 'DungeonSummary',
    method: 'fetchDungeonIndex',
    doc: 'Fetch every dungeon: name, kind, group, difficulty and recommended level.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'dungeons/groups.json',
    module: 'dungeon',
    typeName: 'DungeonGroup',
    method: 'fetchDungeonGroups',
    doc: 'Fetch the dungeon groups, with their reward preview and members.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'dungeons/tabs.json',
    module: 'dungeon',
    typeName: 'DungeonTab',
    method: 'fetchDungeonTabs',
    doc: 'Fetch the tabs of the dungeon list, with the groups each one shows.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'dungeons/types.json',
    module: 'dungeon',
    typeName: 'DungeonType',
    method: 'fetchDungeonTypes',
    doc: 'Fetch the rules of every dungeon type: cost, limit, team and rewards.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'hunts',
    module: 'hunt',
    typeName: 'Hunt',
    method: 'fetchHunt',
    doc: 'Fetch one hunt, with its target, followers, effects, rewards and stages.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'hunts/index.json',
    module: 'hunt',
    typeName: 'HuntSummary',
    method: 'fetchHuntIndex',
    doc: 'Fetch every hunt: name, portrait, difficulty and number of stages.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'abyss',
    module: 'abyss',
    typeName: 'Abyss',
    method: 'fetchAbyss',
    doc: 'Fetch one Abyss mode, with its schedule, rewards, layers, rooms and battles.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'abyss/index.json',
    module: 'abyss',
    typeName: 'AbyssSummary',
    method: 'fetchAbyssIndex',
    doc: 'Fetch every Abyss mode: name, icon and number of layers.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'abyss/tabs.json',
    module: 'abyss',
    typeName: 'AbyssTab',
    method: 'fetchAbyssTabs',
    doc: 'Fetch the tabs the Abyss modes are listed under.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'houses',
    module: 'house',
    typeName: 'House',
    method: 'fetchHouse',
    doc: 'Fetch one property, with its address, price, income, levels and zone.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'houses/index.json',
    module: 'house',
    typeName: 'HouseSummary',
    method: 'fetchHouseIndex',
    doc: 'Fetch every property: name, type, picture, price and zone.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'houses/zones.json',
    module: 'house',
    typeName: 'HouseZone',
    method: 'fetchHouseZones',
    doc: 'Fetch the property zones, with their map pictures and members.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'houses/targetTypes.json',
    module: 'house',
    typeName: 'HouseTarget',
    method: 'fetchHouseTargets',
    doc: 'Fetch the goals of the property system.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'houses/globalEffects.json',
    module: 'house',
    typeName: 'HouseEffect',
    method: 'fetchHouseEffects',
    doc: 'Fetch what a character does for an intel zone, by character level.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'letters',
    module: 'letter',
    typeName: 'Letter',
    method: 'fetchLetter',
    doc: 'Fetch one letter, with its sender, trigger, replies and rewards.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'letters/index.json',
    module: 'letter',
    typeName: 'LetterSummary',
    method: 'fetchLetterIndex',
    doc: 'Fetch every letter: title, category and sender.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'letters/categories.json',
    module: 'letter',
    typeName: 'LetterCategoryGroup',
    method: 'fetchLetterCategories',
    doc: 'Fetch the letter categories in the order of the game, each with its letters.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'mails',
    module: 'mail',
    typeName: 'Mail',
    method: 'fetchMail',
    doc: 'Fetch one mail template, with its links and attachments.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'mails/index.json',
    module: 'mail',
    typeName: 'MailSummary',
    method: 'fetchMailIndex',
    doc: 'Fetch every mail template: title, sender and attachments.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'observations/boards.json',
    module: 'observation',
    typeName: 'ObservationBoard',
    method: 'fetchObservationBoards',
    doc: 'Fetch every observation board, with its texts, reward and place.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'observations/billboards.json',
    module: 'observation',
    typeName: 'Billboard',
    method: 'fetchBillboards',
    doc: 'Fetch every billboard, newspaper and street sign, with its texts and place.',
  },
  {
    kind: 'object',
    scope: 'release',
    path: 'observations/plots.json',
    module: 'observation',
    typeName: 'ObservationPlots',
    method: 'fetchObservationPlots',
    doc: 'Fetch the names and descriptions a street scene draws from.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'observations/barrages.json',
    module: 'observation',
    typeName: 'PlotBarrage',
    method: 'fetchPlotBarrages',
    doc: 'Fetch the thoughts written for street scenes, which the game loads and never shows.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'observations/barrageGroups.json',
    module: 'observation',
    typeName: 'PlotBarrageGroup',
    method: 'fetchPlotBarrageGroups',
    doc: 'Fetch the thought groups of street scenes. Their members are thoughts of `fetchNpcTraits()`.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'compendium',
    module: 'compendium',
    typeName: 'CompendiumEntry',
    method: 'fetchCompendiumEntry',
    doc: 'Fetch one Compendium entry: a book or a piece of gossip.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'compendium/index.json',
    module: 'compendium',
    typeName: 'CompendiumSummary',
    method: 'fetchCompendiumIndex',
    doc: 'Fetch every Compendium entry: name, kind and order.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'compendium/types.json',
    module: 'compendium',
    typeName: 'CompendiumTypeGroup',
    method: 'fetchCompendiumTypes',
    doc: 'Fetch the pages of the Compendium in the order of the game, each with its entries.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'compendium/books',
    module: 'compendium',
    typeName: 'Book',
    method: 'fetchBook',
    doc: 'Fetch one book, letter, stone or painting the player can read, also those outside the Compendium.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'compendium/books.json',
    module: 'compendium',
    typeName: 'BookSummary',
    method: 'fetchBookIndex',
    doc: 'Fetch every readable: name, layout, item and Compendium entry.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'cases',
    module: 'case',
    typeName: 'Case',
    method: 'fetchCase',
    doc: 'Fetch one case, with its stage graph, clue board, clues, conclusions and rewards.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'cases/index.json',
    module: 'case',
    typeName: 'CaseSummary',
    method: 'fetchCaseIndex',
    doc: 'Fetch every case: name, type and picture.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'cases/tabs.json',
    module: 'case',
    typeName: 'CaseTab',
    method: 'fetchCaseTabs',
    doc: 'Fetch the case types in the order of the game, each with its cases.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'quests',
    module: 'quest',
    typeName: 'Quest',
    method: 'fetchQuest',
    doc: 'Fetch one quest, with its steps, actions, rewards, conditions and characters.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'quests/index.json',
    module: 'quest',
    typeName: 'QuestSummary',
    method: 'fetchQuestIndex',
    doc: 'Fetch every quest: name, type and set.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'quests/types.json',
    module: 'quest',
    typeName: 'QuestTypeInfo',
    method: 'fetchQuestTypes',
    doc: 'Fetch the quest types in the order of the game, with label, icons and color.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'quests/sets.json',
    module: 'quest',
    typeName: 'QuestSetGroup',
    method: 'fetchQuestSets',
    doc: 'Fetch the quest sets, each with its quests.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'scenarios',
    module: 'scenario',
    typeName: 'Scenario',
    method: 'fetchScenario',
    named: { exclude: ['index.json', 'lookup.json', 'styles.json'] },
    doc: 'Fetch one dialogue graph, with its speakers, lines, choices and versions.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'scenarios/index.json',
    module: 'scenario',
    typeName: 'ScenarioSummary',
    method: 'fetchScenarioIndex',
    doc: 'Fetch every dialogue graph: type, chapter, number of lines and choices.',
  },
  {
    kind: 'object',
    scope: 'release',
    path: 'scenarios/lookup.json',
    module: 'scenario',
    typeName: 'ScenarioLookup',
    method: 'fetchScenarioLookup',
    dictionaries: [''],
    doc: 'Fetch the graph each scenario ID plays, null for one that is not installed.',
  },
  {
    kind: 'object',
    scope: 'release',
    path: 'scenarios/styles.json',
    module: 'scenario',
    typeName: 'ScenarioStyles',
    method: 'fetchScenarioStyles',
    doc: 'Fetch the windows a line can appear in and the icons of the options.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'scenarios/openings',
    module: 'scenario',
    typeName: 'ScenarioOpenings',
    method: 'fetchScenarioOpenings',
    named: { exclude: [], by: 'locale' },
    dictionaries: [''],
    doc: 'Fetch the first line of every dialogue graph in one language, keyed by graph.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'gacha',
    module: 'gacha',
    typeName: 'GachaBanner',
    method: 'fetchGachaBanner',
    doc: 'Fetch one banner, with its rates, its featured items and everything it can yield.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'gacha/index.json',
    module: 'gacha',
    typeName: 'GachaBannerSummary',
    method: 'fetchGachaBannerIndex',
    doc: 'Fetch every shipped banner. The server decides which ones are open.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'gacha/rules.json',
    module: 'gacha',
    typeName: 'GachaRule',
    method: 'fetchGachaRules',
    doc: 'Fetch the shipped gacha rules, which no shipped banner uses.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'shops',
    module: 'shop',
    typeName: 'Shop',
    method: 'fetchShop',
    doc: 'Fetch one shop, with its tabs and its goods.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'shops/index.json',
    module: 'shop',
    typeName: 'ShopSummary',
    method: 'fetchShopIndex',
    doc: 'Fetch every shop: name, type and number of goods.',
  },
  {
    kind: 'object',
    scope: 'release',
    path: 'shops/byItem.json',
    module: 'shop',
    typeName: 'ShopOffers',
    method: 'fetchShopsByItem',
    dictionaries: [''],
    doc: 'Fetch the shops that sell an item, keyed by item ID.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'shops/collections.json',
    module: 'shop',
    typeName: 'ShopCollection',
    method: 'fetchShopCollections',
    doc: 'Fetch the pages that join several shops.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'activities',
    module: 'activity',
    typeName: 'Activity',
    method: 'fetchActivity',
    doc: 'Fetch one activity, with its tasks, sign-in days and rewards.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'activities/index.json',
    module: 'activity',
    typeName: 'ActivitySummary',
    method: 'fetchActivityIndex',
    doc: 'Fetch every shipped activity. The server decides which ones run.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'activities/dailyMissions.json',
    module: 'activity',
    typeName: 'DailyMission',
    method: 'fetchDailyMissions',
    doc: 'Fetch every daily mission. The server decides which ones a player gets.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'activities/dailyRewards.json',
    module: 'activity',
    typeName: 'DailyReward',
    method: 'fetchDailyRewards',
    doc: 'Fetch the rewards for the points of a day.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'activities/newbieStages.json',
    module: 'activity',
    typeName: 'OnboardingStage',
    method: 'fetchOnboardingStages',
    doc: 'Fetch the stages of the onboarding, each with its tasks and rewards.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'activities/battlePasses.json',
    module: 'activity',
    typeName: 'BattlePass',
    method: 'fetchBattlePasses',
    doc: 'Fetch every Battle Pass, with its levels and rewards.',
  },
  {
    kind: 'object',
    scope: 'release',
    path: 'minigames/balatro.json',
    module: 'minigame',
    typeName: 'ScarletGambit',
    method: 'fetchScarletGambit',
    doc: 'Fetch Scarlet Gambit: levels, players, jokers and the other cards.',
  },
  {
    kind: 'object',
    scope: 'release',
    path: 'minigames/coffee.json',
    module: 'minigame',
    typeName: 'CoffeeGame',
    method: 'fetchCoffeeGame',
    doc: 'Fetch the coffee game: stages, orders, ingredients and add-ins.',
  },
  {
    kind: 'object',
    scope: 'release',
    path: 'minigames/horseRace.json',
    module: 'minigame',
    typeName: 'HorseRace',
    method: 'fetchHorseRace',
    doc: 'Fetch the horse race: tracks and riders.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'wanted_poster_relics',
    module: 'memento',
    typeName: 'Memento',
    method: 'fetchMemento',
    doc: 'Fetch one Memento of the Wanted Poster modes, with its effects.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'wanted_poster_relics/index.json',
    module: 'memento',
    typeName: 'MementoSummary',
    method: 'fetchMementoIndex',
    doc: 'Fetch the Mementos in the order of the game.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'wanted_poster_gems',
    module: 'wanted-catalyst',
    typeName: 'WantedCatalyst',
    method: 'fetchWantedCatalyst',
    doc: 'Fetch one Catalyst of the Wanted Poster modes, with its text per level.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'wanted_poster_gems/index.json',
    module: 'wanted-catalyst',
    typeName: 'WantedCatalystSummary',
    method: 'fetchWantedCatalystIndex',
    doc: 'Fetch the Catalysts of the Wanted Poster modes.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'wanted_poster_gems/tags.json',
    module: 'wanted-catalyst',
    typeName: 'WantedCatalystTagGroup',
    method: 'fetchWantedCatalystTags',
    doc: 'Fetch every tag of these Catalysts, each with the Catalysts that have it.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'wanted_poster_creatures',
    module: 'wanted-silvercraft',
    typeName: 'WantedSilvercraft',
    method: 'fetchWantedSilvercraft',
    doc: 'Fetch one Silvercraft of the Wanted Poster modes.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'wanted_poster_creatures/index.json',
    module: 'wanted-silvercraft',
    typeName: 'WantedSilvercraftSummary',
    method: 'fetchWantedSilvercraftIndex',
    doc: 'Fetch the Silvercrafts of the Wanted Poster modes.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'wanted_poster_creatures/attributeLadder.json',
    module: 'wanted-silvercraft',
    typeName: 'WantedSilvercraftLadderStep',
    method: 'fetchWantedSilvercraftLadder',
    doc: 'Fetch the shipped attributes per quality and level. The values in the game come from the server.',
  },
  {
    kind: 'entities',
    scope: 'release',
    path: 'wanted_poster_adventures',
    module: 'adventure',
    typeName: 'Adventure',
    method: 'fetchAdventure',
    doc: 'Fetch one adventure of the Wanted Poster modes, with its lines and options.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'wanted_poster_adventures/index.json',
    module: 'adventure',
    typeName: 'AdventureSummary',
    method: 'fetchAdventureIndex',
    doc: 'Fetch every adventure: name and number of nodes.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'wanted_poster_adventures/events.json',
    module: 'adventure',
    typeName: 'AdventureEvent',
    method: 'fetchAdventureEvents',
    doc: 'Fetch the events of the rooms: battles, shops and adventures.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'wanted_poster_adventures/blessings.json',
    module: 'adventure',
    typeName: 'PrivilegeCard',
    method: 'fetchPrivilegeCards',
    doc: 'Fetch every Privilege Card, with its effects.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'wanted_poster_adventures/blessingBonds.json',
    module: 'adventure',
    typeName: 'PrivilegeBond',
    method: 'fetchPrivilegeBonds',
    doc: 'Fetch the bonds between Privilege Cards.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'wanted_poster_adventures/talents.json',
    module: 'adventure',
    typeName: 'WantedTalent',
    method: 'fetchWantedTalents',
    doc: 'Fetch every talent of the Wanted Poster modes, with what it unlocks.',
  },
  {
    kind: 'list',
    scope: 'release',
    path: 'wanted_poster_adventures/talentTrees.json',
    module: 'adventure',
    typeName: 'WantedTalentTree',
    method: 'fetchWantedTalentTrees',
    doc: 'Fetch the talent trees.',
  },
];

/**
 * Names for generated types whose derived name reads poorly.
 *
 * Keyed by `<OwningTypeName>.<propertyName>`.
 */
export const TYPE_NAME_OVERRIDES: Readonly<Record<string, string>> = {
  'Achievement.group': 'AchievementGroupReference',
  'CharacterLinksMain.malePlayer': 'CharacterLinksPair',
  'CharacterLinksMain.otherwise': 'CharacterLinksPair',
  'AttributeModifiers.add': 'AttributeModifier',
  'AttributeModifiers.multi': 'AttributeModifier',
  'ImplementAttributeGroup.mainAttributes': 'ImplementAttributeTemplate',
  'ImplementSet.bonuses': 'ImplementSetBonus',
  'Dungeon.group': 'DungeonGroupReference',
  'Abyss.start': 'AbyssMoment',
  'Abyss.end': 'AbyssMoment',
  'Letter.replies': 'LetterReply',
  'ObservationPlotsGroup.names': 'PlotTrait',
  'ObservationPlotsGroup.descriptions': 'PlotTrait',
  'ObservationPlots.unusedNames': 'PlotTrait',
  'ObservationPlots.unusedDescriptions': 'PlotTrait',
  'Case.opening': 'CasePerformance',
  'CaseStage.board': 'CaseBoardStage',
  'CaseBoardStage.performance': 'CasePerformance',
  'QuestStep.actions': 'QuestAction',
  'ScenarioVersion.nodes': 'ScenarioNode',
  'ScenarioVersion.video': 'ScenarioVideo',
  'ScenarioNode.line': 'ScenarioLine',
  'ScenarioNode.option': 'ScenarioOption',
  'ScenarioNode.choice': 'ScenarioChoice',
  'ScenarioNode.skipTarget': 'ScenarioSkip',
  'ScenarioNode.condition': 'ScenarioCondition',
  'ScenarioNode.screens': 'ScenarioScreen',
  'ScenarioLine.voice': 'ScenarioVoice',
  'ScenarioOption.unlock': 'ScenarioUnlock',
  'QuestStep.postActions': 'QuestAction',
  'QuestStep.failureActions': 'QuestAction',
  'QuestStep.postFailureActions': 'QuestAction',
  'QuestStep.operation': 'QuestOperation',
  'QuestOperation.jump': 'QuestJump',
  'QuestAction.links': 'QuestLink',
  'QuestAcceptanceCondition.links': 'QuestLink',
  'QuestAction.navigation': 'QuestNavigation',
  'QuestAction.npc': 'QuestNpcReference',
  'QuestNavigation.npc': 'QuestNpcReference',
  'QuestAction.popup': 'QuestPopup',
  'GachaBannerFeatured.fiveStarCharacters': 'GachaBannerCharacter',
  'GachaBannerFeatured.fourStarCharacters': 'GachaBannerCharacter',
  'GachaBannerFeatured.fiveStarMotives': 'GachaBannerMotive',
  'GachaBannerFeatured.fourStarMotives': 'GachaBannerMotive',
  'GachaBannerDetailItems.fiveStar': 'GachaBannerItem',
  'GachaBannerDetailItems.fourStar': 'GachaBannerItem',
  'GachaBannerDetailItems.threeStar': 'GachaBannerItem',
  'Shop.goods': 'ShopGoods',
  'ShopGoods.start': 'ShopMoment',
  'ShopGoods.end': 'ShopMoment',
  'Activity.tasks': 'ActivityTaskGroup',
  'ActivityTaskGroup.tasks': 'ActivityTask',
  'Activity.signIn': 'ActivitySignInDay',
  'ActivitySignInDay.rewards': 'ActivityReward',
  'ActivityTask.rewards': 'ActivityReward',
  'Activity.previewItems': 'ActivityItem',
  'Activity.currencies': 'ActivityItem',
  'DailyReward.rewards': 'DailyRewardItem',
  'OnboardingStage.tasks': 'OnboardingTask',
  'BattlePass.start': 'BattlePassMoment',
  'BattlePass.end': 'BattlePassMoment',
  'ScarletGambitLevel.rounds': 'ScarletGambitRound',
  'CoffeeGame.stages': 'CoffeeStage',
  'CoffeeGame.orders': 'CoffeeOrder',
  'CoffeeGame.ingredients': 'CoffeeIngredient',
  'CoffeeGame.addIns': 'CoffeeAddIn',
  'CoffeeGame.addInGroups': 'CoffeeAddInGroup',
  'CoffeeStage.unlock': 'CoffeeUnlock',
  'CoffeeAddIn.unlock': 'CoffeeUnlock',
  'CoffeeStage.replayReward': 'CoffeeReward',
  'CoffeeStageRankRewards.s': 'CoffeeReward',
  'CoffeeStageRankRewards.a': 'CoffeeReward',
  'CoffeeStageRankRewards.b': 'CoffeeReward',
  'HorseRaceTrack.replayReward': 'HorseRaceReward',
  'HorseRaceTrackRewards.first': 'HorseRaceReward',
  'HorseRaceTrackRewards.second': 'HorseRaceReward',
  'HorseRaceTrackRewards.third': 'HorseRaceReward',
  'WantedCatalyst.sources': 'WantedCatalystReference',
  'WantedCatalyst.usedIn': 'WantedCatalystReference',
  'AdventureNode.lines': 'AdventureLine',
  'AdventureNode.options': 'AdventureOption',
};

/**
 * Types for generated properties the inference cannot narrow on its own.
 *
 * Keyed by `<TypeName>.<propertyName>`.
 */
export const PROP_TYPES: Readonly<Record<string, string>> = {
  'MarkerLayerSummary.layer': 'MarkerLayerName',
  'CaseStage.advanceType': 'OpenNamedValue',
  'PrivilegeCardEffect.type': 'OpenNamedValue',
};

/** Types of {@link PROP_TYPES} that live in the shared module. */
export const SHARED_PROP_TYPES: readonly string[] = ['OpenNamedValue'];

/**
 * Doc comments for generated properties whose meaning is not obvious.
 *
 * Keyed by `<TypeName>.<propertyName>`.
 */
export const PROP_NOTES: Readonly<Record<string, string>> = {
  'Character.displayable':
    'Whether the game shows the character on its roster. Hidden ones are story and system entries.',
  'Character.mainCharacter': 'Whether this is one of the two Detective protagonists.',
  'Character.title': 'Empty for a character without a title.',
  'Character.signatureMotiveId': 'The Motive this character is the signature holder of.',
  'Character.affinity': 'Null for a character without an affinity profile.',
  'Character.defaultSkinId': "Can name another character's skin, as the hidden characters do.",
  'CharacterSummary.displayable':
    'Whether the game shows the character on its roster. Hidden ones are story and system entries.',
  'CharacterSummary.mainCharacter': 'Whether this is one of the two Detective protagonists.',
  'CharacterSummary.detail': 'Path of the character document, relative to the release root.',
  'CharacterLevelCurve.ascension':
    'Ascension the state belongs to. A level with an ascension appears before and after it.',
  'CharacterLevelCurve.maxHp': 'Value before the game rounds it down for display.',
  'CharacterLevelCurve.attack': 'Value before the game rounds it down for display.',
  'CharacterLevelCurve.defence': 'Value before the game rounds it down for display.',
  'CharacterLevelCost.experience': 'Experience from this level to the next one.',
  'CharacterAscension.level': 'Ascension the character has before paying.',
  'CharacterAscension.maxLevel': 'Level cap at that ascension.',
  'CharacterSkill.description': 'Resolved text. The values are already filled in.',
  'CharacterSkill.initialLevel': 'The level shown is this plus the node level of an upgrade.',
  'CharacterSkillDetail.values': 'One formatted value per skill level.',
  'CharacterSkillUpgradeCost.requiredAscension': 'Ascension the upgrade needs, 0 for none.',
  'CharacterAffinity.socialIdentity':
    "The profile columns are misnamed at the source; these keys follow the game's own labels.",
  'CharacterAffinityIntel.unlockLevel': 'Trust level that reveals this entry.',
  'CharacterAffinityIntel.icon': 'Only a relationship entry has one.',
  'CharacterAffinityVoiceLine.unlockLevel': 'Trust level that unlocks this quote.',
  'CharacterAffinityVoiceLine.voiceId':
    "The line's `VoiceID`, shared by the characters that speak the same line.",
  'CharacterAffinityVoiceLineAudio.wwiseId': 'Row of the audio table the line plays.',
  'CharacterAffinityVoiceLineAudio.languages': 'Only the voice languages that have a recording.',
  'CharacterAffinityPreferredGift.preferredValue':
    'Trust the gift gives this character, the bonus included.',
  'CharacterProgression.maxLevels': 'Level cap by ascension.',
  'CharacterProgression.scales':
    'Stat scale of every level state, in units of 0.0001 of the base attribute.',
  'CharacterProgression.costs': 'Level costs by rarity value.',
  'CharacterLinks.byDefaultSkin': 'Character ids by the skin they wear by default.',
  'CharacterLinks.byElement': 'Character ids by Reactor attribute id.',
  'CharacterLinks.byBattlePosition': 'Character ids by combat style id.',
  'Attribute.name': "The attribute's engine name, the key other documents refer to it by.",
  'Attribute.label': 'Null for an attribute the game never shows.',
  'Attribute.permyriad':
    'Whether the raw value is a permyriad percentage rather than a flat number.',
  'Attribute.display': 'Panels that list this attribute, with its group and order inside each.',
  'Attribute.modifiers':
    'The two bonuses the game derives from an attribute, null when it shows no label for one.',
  'AttributeModifiers.add': 'The flat bonus, named `<attribute>_Add`.',
  'AttributeModifiers.multi': 'The ratio bonus, named `<attribute>_Multi`. Always a percentage.',
  'AttributeSummary.label': 'Null for an attribute the game never shows.',
  'AttributeSummary.permyriad':
    'Whether the raw value is a permyriad percentage rather than a flat number.',
  'AttributeSummary.detail': 'Path of the attribute document, relative to the release root.',
  'AttributePanel.panel': 'Screen of the game the panel belongs to, such as `CharacterTotal`.',
  'AttributePanelGroupAttribute.name':
    'Engine name of the attribute, or of one of its two modifiers.',
  'AttributePanelGroupAttribute.attributeId': 'The attribute, also for a modifier of it.',
  'UnlockCondition.type': 'Whether every event has to be met (`UnlockAnd`) or any (`UnlockOr`).',
  'UnlockCondition.lockedDescription': 'What the game shows while the condition is not met.',
  'UnlockCondition.unlockedDescription': 'What the game shows when the condition is met.',
  'UnlockConditionSummary.type':
    'Whether every event has to be met (`UnlockAnd`) or any (`UnlockOr`).',
  'UnlockConditionSummary.lockedDescription': 'What the game shows while the condition is not met.',
  'UnlockConditionSummary.detail': 'Path of the condition document, relative to the release root.',
  'UnlockFeature.name': 'Can miss locales: two names exist in Simplified Chinese only.',
  'UnlockFeature.title': 'Heading of the small unlock notice.',
  'UnlockFeature.unlockedDescription': 'Blank for every feature of this build that has one.',
  'UnlockFeature.system': 'Null for a feature that is not a system of its own.',
  'UnlockFeature.popup': 'How the game announces the feature, `Unlock_None` for not at all.',
  'UnlockFeature.conditions': 'Every one of them has to be met.',
  'UnlockEvent.arguments': 'Ids and limits as the event type reads them, left as text.',
  'UnlockEvent.conditionIds': 'Empty for an event no unlock condition uses.',
  'Buff.id': 'The `BuffEffectID` of the buffs that show this entry.',
  'Buff.beneficial': 'Whether the arrow beside the icon points up.',
  'Buff.gameplay': 'Every buff and level that shows this entry. Empty when none does.',
  'BuffGameplay.duration': 'Milliseconds. The buff bar shows -1 without a countdown.',
  'BuffGameplay.tickInterval': 'Milliseconds, as configured.',
  'BuffGameplay.tag': 'Buffs with the same tag replace each other by `tagPriority`. 0 for none.',
  'BuffGameplayAttributeChange.modifier':
    'Null changes the attribute itself, `Add` adds a flat bonus, `Multi` a ratio in units of 0.0001.',
  'BuffSummary.id': 'The `BuffEffectID` of the buffs that show this entry.',
  'BuffSummary.buffIds': 'Buffs that show this entry.',
  'BuffSummary.detail': 'Path of the buff document, relative to the release root.',
  'Annotation.name': 'Null for an entry that is empty in the game data.',
  'ElementAbnormality.id': 'Reactor attribute id for 1 to 7. 8 is the effect of three mixed ones.',
  'AffixAtom.trigger':
    "Expression in the game's own syntax. Name its codes through `affixes/actions.json`.",
  'AffixAtom.chain': 'Up to five conditions, each with the behaviour it leads to.',
  'AffixSummary.atoms': 'Number of atoms.',
  'AffixSummary.detail': 'Path of the affix document, relative to the release root.',
  'AffixAction.name': 'Native class of the action.',
  'AffixAction.kind': '`function`, `trigger`, `condition` or `behaviour`.',
  'Item.name':
    'Null for an item the game has no text for. Can hold markup, such as an italic title.',
  'Item.description':
    'Resolved text. Two unreleased Epiphanies keep a `{2}`-style gap, as the game prints it.',
  'Item.showType': 'Row of `items/types.json`, finer than `type`.',
  'Item.typeLabel': 'What the tooltip calls the item, such as Gift or Enhancement Materials.',
  'Item.useParams':
    'Meaning depends on `useType`. `useEffect`, `choices` and `uses` hold what is resolved.',
  'Item.useEffect': 'What eating or using it does. Null for an item without a buff effect.',
  'Item.choices': 'What a selection box offers. The player picks `count` of the items.',
  'Item.sources': 'Where the game says the item is obtained, in its order.',
  'Item.gift': 'Trust the item gives as a gift. Null for an item that is no gift.',
  'Item.uses': 'Everything that needs the item, as ids.',
  'Item.variants': 'How the item looks for a female and a male player, when that differs.',
  'ItemGift.preferredValue': 'Trust it gives a character that prefers it, the bonus included.',
  'ItemGift.limitedTo': 'The only characters that take it. Empty for a gift anyone takes.',
  'ItemSource.jump': 'Screen the game opens from this entry. Null when it is only text.',
  'ItemSourceJump.arguments': 'Arguments as the screen reads them, left as text.',
  'ItemUseEffect.cooldown': 'Seconds.',
  'ItemUseEffectBuff.effectId': 'Entry of the buff bar, a document of the `buffs` group.',
  'ItemUsesRecipes.producedBy': 'Recipes that make the item.',
  'ItemUsesRecipes.consumedBy': 'Recipes that take it as an ingredient or are paid in it.',
  'ItemUsesRecipes.unlocks': 'Recipes it teaches.',
  'ItemUsesCharacters.ascension': 'Characters whose Potential Break costs it.',
  'ItemUsesCharacters.skills': 'Characters whose skill upgrades cost it.',
  'ItemUsesCharacters.attributes': 'Characters whose attribute nodes cost it.',
  'ItemUsesCharacters.awakening': 'Characters whose Psyche it awakens.',
  'ItemUsesMotives.ascension': 'Motives whose ascension costs it.',
  'ItemSummary.name': 'Null for an item the game has no text for.',
  'ItemSummary.showType': 'Row of `items/types.json`, finer than `type`.',
  'ItemSummary.detail': 'Path of the item document, relative to the release root.',
  'Food.useEffect': 'What eating it does. Null for three dishes without an effect.',
  'Food.sources': 'Where the game says the food is obtained, in its order.',
  'FoodSummary.useEffect': 'What eating it does. Null for three dishes without an effect.',
  'FoodSummary.detail': 'Path of the food document, relative to the release root.',
  'Motive.type': '`Souvenir` for the two Motives that cannot be refined.',
  'Motive.itemId': 'The item that grants the Motive.',
  'Motive.description': 'Story of the Motive.',
  'Motive.character': 'The character it is the signature Motive of. Null for most.',
  'Motive.baseAttributes': 'Before the scale of the level is applied.',
  'Motive.subAttributes':
    'At the first tier. The first sentence of the effect states the same bonus, so do not add the two.',
  'Motive.levelCurve': 'Every level state, up to the last ascension of this Motive.',
  'Motive.breakSkin': 'Look the last ascension unlocks. Null for a Motive that never reaches it.',
  'Motive.variants': 'How the Motive looks for a female and a male player, when that differs.',
  'MotiveAscension.level': 'Ascension the Motive has before paying. The last step costs nothing.',
  'MotiveAscension.maxLevel': 'Level cap at that ascension.',
  'MotiveEffect.rank': 'The tier the effect belongs to, 1 to 5.',
  'MotiveEffect.description': 'Resolved text. The values are already filled in.',
  'MotiveEffect.subAttributeScale': 'In units of 0.0001.',
  'MotiveEffect.subAttributes': 'Value of each sub attribute at this tier, by attribute name.',
  'MotiveImages.portrait': 'Null for the two souvenirs.',
  'MotiveLevelCurve.ascension':
    'Ascension the state belongs to. A level with an ascension appears before and after it.',
  'MotiveLevelCurve.maxHp': 'Value before the game rounds it down for display.',
  'MotiveLevelCurve.attack': 'Value before the game rounds it down for display.',
  'MotiveBreakSkin.ascension': 'Ascension that unlocks it.',
  'MotiveBreakSkin.card': 'Null when the card of the Motive stays.',
  'MotiveBreakSkin.artwork': 'Null when the artwork of the Motive stays.',
  'MotiveSubAttribute.name': 'Engine name, with `_Multi` for a ratio bonus.',
  'MotiveSummary.character': 'The character it is the signature Motive of. Null for most.',
  'MotiveSummary.detail': 'Path of the motive document, relative to the release root.',
  'MotiveProgression.maxLevels': 'Level cap by ascension.',
  'MotiveProgression.scales':
    'Stat scale of every level state, in units of 0.0001 of the base attribute.',
  'EquipmentSlot.name': 'Null for slot 6, which the game does not present.',
  'EquipmentSlot.mainAttribute': 'Null for a slot whose main attribute is rolled.',
  'EquipmentRarityRules.subAttributeCounts': 'How many sub attributes a new piece can start with.',
  'EquipmentRarityRules.wishCost': 'Empty for a rarity that cannot be wished on.',
  'EquipmentMainAttributesInitial.percentage':
    'Whether the bonus is a ratio of the attribute instead of a flat amount.',
  'EquipmentLevel.experience': 'Experience from this level to the next one, 0 at the last.',
  'EquipmentSummary.name': 'Name of the set, because a piece has none of its own.',
  'EquipmentSummary.detail': 'Path of the equipment document, relative to the release root.',
  'Epiphany.itemId': 'The item that grants the copy.',
  'Epiphany.level': '1 for every current copy. Only the discarded ones have a higher level.',
  'Epiphany.discarded':
    "Whether the game's own text marks the copy as abandoned. Its effect values do not fit its text.",
  'Epiphany.backstory': 'Simplified Chinese only for a discarded copy.',
  'Epiphany.addendums': 'What each Addendum adds to the story. Empty for a discarded copy.',
  'Epiphany.guaranteedPoolIds': 'Addendum pool a run of rolls without a useful Addendum ends in.',
  'Epiphany.copies': 'Every copy of the same title, itself included.',
  'EpiphanyCopies.current':
    'Lowest rarity first. Empty for a title that only has a discarded copy.',
  'EpiphanyMainAttribute.name': 'Engine name, with `_Multi` for a ratio bonus.',
  'EpiphanySubAttribute.name': 'Engine name, with `_Multi` for a ratio bonus.',
  'EpiphanySubAttribute.upgrades': 'The steps a duplicate copy raises it by, 0 to 5.',
  'EpiphanySummary.level': '1 for every current copy. Only the discarded ones have a higher level.',
  'EpiphanySummary.discarded': "Whether the game's own text marks the copy as abandoned.",
  'EpiphanySummary.copies': 'Every copy of the same title, itself included.',
  'EpiphanySummary.detail': 'Path of the Epiphany document, relative to the release root.',
  'Addendum.attribute': 'Null for an Addendum that raises skill levels instead.',
  'Addendum.skills': 'Skill types it raises. Empty for an attribute Addendum.',
  'Addendum.levels': 'Rolling the same Addendum again raises its level.',
  'Addendum.pools': 'Pools that can yield it.',
  'AddendumLevel.value': 'Raw attribute value, or skill levels.',
  'AddendumLevel.description': 'The line as the game prints it.',
  'AddendumPool.weight': 'Relative weight inside the pool.',
  'WorldMap.projection': 'Conversion from world coordinates to pixels on the full map.',
  'WorldMap.worldIds':
    'The open world and the sewers below it. A marker of these can be on the map.',
  'WorldMap.preview': 'The whole map in one image, reduced by `scale`.',
  'WorldMapTile.pixel': 'Top left corner of the tile on the map.',
  'WorldMapTile.mask': 'Which part of the tile a region uncovers, one region per channel.',
  'WorldMapTile.extraMask': 'Second mask of a tile with more than four regions.',
  'WorldMapRegion.labelPosition': 'In world coordinates.',
  'BattlefieldRewardGroupLevel.crisisLevel': 'Lowest Crisis Level the entry applies to.',
  'BattlefieldRewardGroupLevelItem.count': '0 when the game shows the item without a number.',
  'RandomDropGroupChoice.weight': 'Relative weight inside the group. The server rolls it.',
  'MapQuest.source': 'With `id`, the quest of a `QuestPointMarker`.',
  'MapQuest.name': 'Null for a quest the game does not name.',
  'LandmarkMarker.pixel': 'Null in a world that has no map.',
  'LandmarkMarker.onWorldMap':
    'Whether the marker is on a tile of the open world that a region uncovers.',
  'FunctionalNpcMarker.pixel': 'Null in a world that has no map.',
  'FunctionalNpcMarker.onWorldMap':
    'Whether the marker is on a tile of the open world that a region uncovers.',
  'FunctionalNpcMarker.radius':
    'How far the real place can be from `world`, in world units. Null for an exact position.',
  'CollectibleMarker.pixel': 'Null in a world that has no map.',
  'CollectibleMarker.onWorldMap':
    'Whether the marker is on a tile of the open world that a region uncovers.',
  'QuestPointMarker.pixel': 'Null in a world that has no map.',
  'QuestPointMarker.onWorldMap':
    'Whether the marker is on a tile of the open world that a region uncovers.',
  'PatrolMarker.pixel': 'Null in a world that has no map.',
  'PatrolMarker.onWorldMap':
    'Whether the marker is on a tile of the open world that a region uncovers.',
  'PatrolMarker.radius':
    'How far the real place can be from `world`, in world units. Null for an exact position.',
  'DuctMarker.pixel': 'Null in a world that has no map.',
  'DuctMarker.onWorldMap':
    'Whether the marker is on a tile of the open world that a region uncovers.',
  'PoiFlagMarker.pixel': 'Null in a world that has no map.',
  'PoiFlagMarker.onWorldMap':
    'Whether the marker is on a tile of the open world that a region uncovers.',
  'SeatMarker.pixel': 'Null in a world that has no map.',
  'SeatMarker.onWorldMap':
    'Whether the marker is on a tile of the open world that a region uncovers.',
  'FunctionalNpcMarker.icon': 'Icon on the big map.',
  'FunctionalNpcMarker.topIcon': 'Icon in the panel of the big map.',
  'FunctionalNpcMarker.unlockConditionIds': 'Conditions of the account before the game shows it.',
  'CollectibleMarker.kind': '`chest` or `normal`.',
  'CollectibleMarker.randomDropId': 'What a chest can hold, in `fetchRandomDrops`.',
  'CollectibleMarker.locked': 'Whether it starts locked, until `unlock` is met.',
  'PatrolMarker.monsters': 'The enemies that walk there.',
  'PatrolMarker.battlefieldId': 'The battle they start, in `fetchBattlefields`.',
  'PatrolMarker.rewardGroupId': 'What the battle shows as reward, in `fetchBattlefieldRewards`.',
  'PatrolMarker.periods': 'Times of day the patrol is there. Empty for always.',
  'PatrolMarker.weathers': 'Weathers the patrol is there in. Empty for always.',
  'QuestPointMarker.source': '`source` and `id` together identify the point.',
  'Implement.itemId': 'The item that grants the copy.',
  'Implement.level': 'Character level it takes to equip the copy: 20, 40, 60 or 70.',
  'Implement.backstory': 'Story of the set, the same for its four pieces.',
  'Implement.mainAttributes': 'Grow with rarity and level.',
  'Implement.subAttributes': 'Grow with rarity and improvements, not with level.',
  'Implement.decomposeRewards':
    'For a copy that was not improved. Every improvement adds the same amount again.',
  'Implement.copies':
    'Every copy of the same set and slot, itself included, by rarity and then level.',
  'ImplementMainAttribute.scale':
    'Permyriad multiplier of this copy, resolved from `scaleId`, rarity and level.',
  'ImplementMainAttribute.value': 'Not rounded. The game rounds it down to print it.',
  'ImplementSubAttribute.value': 'Value of a copy that was not improved.',
  'ImplementSubAttribute.upgrades':
    'The values after 0 to 5 improvements. Any copy of the same set, rarity and level pays for one.',
  'ImplementSubAttributeUpgrade.value': 'Not rounded. The game rounds it down to print it.',
  'ImplementSummary.slotId': 'Head, Neck, Secondary Weapon or Accessory, as 1 to 4.',
  'ImplementSummary.detail': 'Path of the Implement document, relative to the release root.',
  'ImplementSet.backstory': 'The same text as on each of its Implements.',
  'ImplementSetBonus.pieces': 'Pieces of the set the bonus needs; every set asks for all four.',
  'ImplementSetPiece.id': 'The copy of the lowest rarity and level, which stands for the piece.',
  'ImplementSetPiece.copies': 'Every copy of the piece, by rarity and then level.',
  'ImplementSetSummaryPiece.id':
    'The copy of the lowest rarity and level, which stands for the piece.',
  'ImplementSetSummaryPiece.copies': 'Every copy of the piece, by rarity and then level.',
  'ImplementSetSummary.detail': 'Path of the set document, relative to the release root.',
  'Catalyst.description': 'Resolved text. The values are already filled in.',
  'Catalyst.effectTags': 'What the game filters the list by.',
  'Catalyst.elementLimits':
    'Characters of a Reactor attribute the team needs. Empty for every Catalyst of this build.',
  'Catalyst.recommendedFor': 'Characters Quick Equip can pick it for.',
  'CatalystRecommendedFor.fallback': 'Whether it is only on the second list of Quick Equip.',
  'CatalystTag.score': 'How well the Catalyst matches a character carrying the same tag.',
  'CatalystType.color':
    'Null for the type no Reactor attribute claims, which the game draws white.',
  'CatalystType.element': 'The Reactor attribute whose icon the type has. Null for none.',
  'CatalystSummary.effectTags': 'What the game filters the list by.',
  'CatalystSummary.detail': 'Path of the Catalyst document, relative to the release root.',
  'CatalystSummaryType.color':
    'Null for the type no Reactor attribute claims, which the game draws white.',
  'CatalystSummaryType.element': 'The Reactor attribute whose icon the type has. Null for none.',
  'CatalystConfig.slotCosts': 'Reactor Power the first, second and third Catalyst cost.',
  'CatalystConfig.powerLimits': 'What one team can spend, per Crisis Level.',
  'CatalystRecommendation.priority':
    'Quick Equip serves the characters of a team from the highest to the lowest.',
  'CatalystRecommendation.slots': 'How many Catalysts Quick Equip gives the character.',
  'CatalystRecommendation.preferredGemIds': 'Tried first, in this order.',
  'CatalystRecommendation.fallbackGemIds':
    'Tried when the first list leaves a slot empty, in this order.',
  'Silvercraft.family':
    'Product line. Null for the three Silvercrafts the game has no presentation for.',
  'Silvercraft.worldLevelCoefficient': 'Levels the Silvercraft gains per Crisis Level.',
  'Silvercraft.levels': 'Level it fights at per Crisis Level, already resolved.',
  'Silvercraft.skill': 'Null for the three Silvercrafts the game has no presentation for.',
  'Silvercraft.items':
    'Every item that grants it, by rarity. Empty for the three Silvercrafts without a presentation.',
  'SilvercraftItem.craftsInto': 'What two copies craft into. Null when they do not.',
  'SilvercraftSummary.family':
    'Product line. Null for the three Silvercrafts the game has no presentation for.',
  'SilvercraftSummary.icon': 'Null for the three Silvercrafts the game has no presentation for.',
  'SilvercraftSummary.detail': 'Path of the Silvercraft document, relative to the release root.',
  'SilvercraftAttribute.permyriad':
    'Whether the raw value is a permyriad percentage rather than a flat number.',
  'SilvercraftLadderStep.rarity': 'Rarity of the item that granted it.',
  'Achievement.name': 'Can hold markup, such as a gendered word.',
  'Achievement.description': 'Resolved text. The required count is already filled in.',
  'Achievement.eventType': 'Progress event the game counts.',
  'Achievement.arguments': 'Ids and limits as the event type reads them, left as text.',
  'Achievement.order': 'Position inside the group.',
  'AchievementSummary.name': 'Can hold markup, such as a gendered word.',
  'AchievementSummary.description': 'Resolved text. The required count is already filled in.',
  'AchievementSummary.order': 'Position inside the group.',
  'AchievementSummary.detail': 'Path of the achievement document, relative to the release root.',
  'AchievementGroup.order': 'Position inside the category.',
  'AchievementGroup.category': 'Tab the group sits under.',
  'AchievementGroup.rewards': 'What finishing the whole group pays. Empty for most.',
  'AchievementGroup.achievementIds': 'The achievements of the group, in the order of the game.',
  'Recipe.type': 'Crafting tab, a row of `recipes/types.json`.',
  'Recipe.currencyCost': 'Amount of `currency` one craft costs, 0 for none.',
  'Recipe.shortcutGroup':
    'Chain the recipe belongs to; Craft Materials has 33 chains of three tiers.',
  'Recipe.unlockItems': 'Items that teach the recipe. Empty for most.',
  'Recipe.hiddenUntilUnlocked': 'Whether the bench leaves the recipe out while it is locked.',
  'RecipeIngredient.acceptedItems': 'Items accepted for this slot; the player picks one.',
  'RecipeSummary.type': 'Crafting tab, a row of `recipes/types.json`.',
  'RecipeSummary.currencyCost': 'Ounce one craft costs, 0 for none.',
  'RecipeSummary.shortcutGroup':
    'Chain the recipe belongs to; Craft Materials has 33 chains of three tiers.',
  'RecipeSummary.unlockItemIds': 'Items that teach the recipe. Empty for most.',
  'RecipeSummary.hiddenUntilUnlocked':
    'Whether the bench leaves the recipe out while it is locked.',
  'RecipeSummary.detail': 'Path of the recipe document, relative to the release root.',
  'RecipeSummaryIngredient.itemIds': 'Items accepted for this slot; the player picks one.',
  'Collectible.name': 'Name the exploration screen counts the template under. Most have none.',
  'Collectible.drops': 'What the game shows. A count of 0 means that the game prints no number.',
  'Collectible.randomDropId':
    'Key into the random drops of the map, for a chest whose content varies.',
  'Collectible.liquidRestored': 'Numbers of the table. What each one stands for is not known.',
  'Collectible.teamHealthRestored': 'Numbers of the table. What each one stands for is not known.',
  'CollectibleArea.diameter': 'In metres.',
  'WorldLevel.name': 'Name of the district, for a level that is one.',
  'WorldLevel.level': 'Package of the level inside the game files.',
  'IndoorMap.markerWorldId': 'World whose markers the map shows while inside.',
  'NpcPlacement.radius':
    'How far off the place can be, in metres. Null when the game files hold the exact position.',
  'NpcPlacement.height': 'Null when only the server knows the position.',
  'NpcConversation.dialogues':
    'Speech bubbles. One template has several, and the game shows one of them.',
  'Dungeon.name': 'Null for a dungeon the game has no screen for.',
  'Dungeon.rewards': 'What the game shows. A count of 0 means that the game prints no number.',
  'DungeonGroup.buttonText': 'Text of the start button when playing with a gamepad.',
  'Hunt.spawns': 'Empty when the battlefield places nobody itself. The target is still fought.',
  'Abyss.start': 'Authored start. The server decides when a mode really opens.',
  'Abyss.end': 'Authored end. The server decides when a mode really closes.',
  'House.listed':
    'Whether the property screen lists the zone. The other houses cannot be seen in the game yet.',
  'HouseSummary.listed':
    'Whether the property screen lists the zone. The other houses cannot be seen in the game yet.',
  'House.realEstateName': 'Shown as the owner until the player buys the property.',
  'House.ownerName': 'Shown as the owner after the purchase.',
  'Letter.translated': 'Whether title and body exist in every language of the release.',
  'Letter.replyReceiver': 'Who the reply goes to. The sender, when the game names nobody else.',
  'LetterTrigger.arguments': 'Ids and limits as the server reads them. The client does not.',
  'LetterReply.trigger': 'What the reply causes: trust with a character, or a quest.',
  'LetterSummary.replies': 'Number of replies to choose from.',
  'Mail.translated': 'Whether title and body exist in every language of the release.',
  'Mail.title': 'Null for a template whose text is not installed.',
  'Mail.content':
    'The links are taken out, as the game does. `{0}` is a value the server fills in.',
  'Mail.links': 'The buttons under the mail. Empty for a mail without one.',
  'ObservationBoard.collection': 'Null for a board that counts towards no collection.',
  'ObservationBoardCollection.rewards': 'Null for one board, whose reward has an unknown form.',
  'Billboard.style': 'A `Street` sign only shows its title.',
  'PlotBarrage.shown': 'Always false: the game loads the row and never shows it.',
  'PlotBarrageGroup.barrageIds': 'Thoughts of `fetchNpcTraits()`, not of `fetchPlotBarrages()`.',
  'Book.name': 'The title in the book, else the name of its item.',
  'Book.translated': 'Whether every text of the book exists in every language of the release.',
  'Book.compendiumId': 'The Compendium entry that shows the book.',
  'CompendiumEntry.book': 'Null for gossip.',
  'CompendiumEntry.gossip': 'Null for a book.',
  'Case.stages': 'Every stage, breadth first from the start stage.',
  'Case.boardStageIds': 'The board stages in the order the clue board draws them.',
  'Case.truthReview': 'What the game tells after the case is closed.',
  'CaseStage.board': 'The stages of the clue board that belong to this one.',
  'CaseStage.advanceType': 'Five stages have a type the installed game does not name.',
  'CaseStage.endingType': 'Whether the stage is the true or a false ending.',
  'CaseBoardStage.scenarioId': 'Scenario that plays when the stage is done.',
  'CaseBoardStage.listed': 'Whether the clue board lists the stage itself.',
  'CasePerformance.id': 'Id of a clip. The clips are not part of a release.',
  'CaseClue.scenarioId': 'Scenario that plays when the clue is placed.',
  'CaseClue.wrongPlacementScenarioId':
    'Scenario that plays when the clue is placed at a wrong button.',
  'Quest.translated':
    'Whether the texts exist in every language of the release, null for a quest without texts.',
  'Quest.hidden':
    'Whether the quest panel hides the quest, null for a quest the panel cannot show.',
  'Quest.family': 'Which of the four quest systems the quest belongs to.',
  'Quest.objective': 'What to do at a place on the map.',
  'Quest.rewards': 'What the game shows. The server can give more.',
  'Quest.point': 'The place on the map of a `POIQuest`.',
  'Quest.steps': 'In the order the game plays them.',
  'Quest.npcs': 'The characters the quest puts into the world.',
  'QuestNpc.templateId': 'Conversation template, see `fetchNpcConversations()`.',
  'QuestNpc.infoId': 'NPC document, see `fetchNpc()`. Null for a passer-by.',
  'QuestStep.rollbackStepId': 'Step the quest falls back to when this one fails.',
  'QuestAction.type': 'Null for an action only the server knows.',
  'QuestAction.parameters': 'As the type reads them, left as text.',
  'QuestAction.links':
    'What the parameters name: a scenario, case, letter, book, guide or character.',
  'QuestAction.serverType': 'Goal the server checks. The client has no names for them.',
  'QuestNpcReference.name': 'Null for a character that is not in the client, and for a passer-by.',
  'QuestSummary.hidden':
    'Whether the quest panel hides the quest, null for a quest the panel cannot show.',
  'QuestSummary.detail': 'Path of the quest document, relative to the release root.',
  'Scenario.id':
    'Name of the graph, such as `c_30000`. A scenario ID leads here through the lookup.',
  'Scenario.type':
    'A a video, B a sequence, C a scene, D people in the street, E1 a talk, F a voice over, G an outing.',
  'Scenario.scenarioIds': 'Every scenario ID that plays the graph. Empty for one nothing plays.',
  'Scenario.styleId': 'Window of the lines, see `fetchScenarioStyles()`. Null for speech bubbles.',
  'Scenario.translated': 'Whether every text exists in every language. Null without texts.',
  'Scenario.quests': 'Quests that play the graph.',
  'Scenario.caseIds': 'Cases that play the graph.',
  'Scenario.npcTemplateIds': 'Conversation templates that play it, see `fetchNpcConversations()`.',
  'Scenario.speakers': 'Everyone a line names. Speaker 0 is the player.',
  'ScenarioSpeaker.name': 'Null for a name that is not installed.',
  'ScenarioVersion.player': 'Player the version is for. Null when both see it.',
  'ScenarioVersion.used': 'False for a male version the game never plays.',
  'ScenarioVersion.nodes':
    'In reading order: a node after those that lead to it, options in the order of the choice.',
  'ScenarioVideo.perPlayer': 'Whether the male player sees another movie.',
  'ScenarioNode.driveType': 'What starts the node.',
  'ScenarioNode.nextNodeIds': 'The first one follows, unless the node is a choice.',
  'ScenarioNode.reachable': 'False for a node that nothing leads to.',
  'ScenarioNode.triggerTime': 'Second of the video at which the node plays.',
  'ScenarioNode.frame': 'Frame of the sequence at which the node plays.',
  'ScenarioNode.duration': 'Seconds the node lasts.',
  'ScenarioNode.option': 'What the player can say. The choice that offers it names the node.',
  'ScenarioNode.skipTarget': 'Set on a node the skip button jumps to.',
  'ScenarioNode.screens': 'Windows with texts or pictures of their own that the node opens.',
  'ScenarioLine.text': 'Null for a text that no installed language has.',
  'ScenarioLine.shown': 'False when the game does not print the line.',
  'ScenarioLine.speakerId': 'One of the speakers of the document. Null when no name is shown.',
  'ScenarioLine.actorId': 'The character on the scene that speaks.',
  'ScenarioVoice.player': 'Set when only this player hears the recording.',
  'ScenarioVoice.languages':
    'Every language that has a recording. English and Japanese have files.',
  'ScenarioOption.text':
    'Null for an object the player picks in the scene, and for a text that no language has.',
  'ScenarioOption.styleId': 'Icon of the option, see `fetchScenarioStyles()`. 99 leaves the talk.',
  'ScenarioUnlock.stepId': 'Quest step that has to be done before the option opens.',
  'ScenarioUnlock.text': 'What the locked option says.',
  'ScenarioChoice.panel': 'Window of a choice that is no plain list.',
  'ScenarioChoice.timeLimit': 'Seconds to choose.',
  'ScenarioChoice.otherwiseNodeId': 'Follows when every option was taken or the time is up.',
  'ScenarioChoice.autoNodeIds': 'Order in which auto play picks.',
  'ScenarioSkip.summary': 'What the skipped part was about.',
  'ScenarioSummary.lines': 'Number of printed lines, options not counted.',
  'ScenarioSummary.scenarios': 'Number of scenario IDs that play the graph.',
  'ScenarioSummary.detail': 'Path of the document, relative to the release root.',
  'ScenarioStyles.lines': 'Windows by the `styleId` of a line.',
  'ScenarioStyles.options': 'Icons by the `styleId` of an option.',
  'GachaBanner.permanent': 'The other banners run for a limited time, which the server decides.',
  'GachaBanner.sortOrder': 'The game lists the highest first.',
  'GachaBanner.rates': 'The odds as the rules page of the game states them.',
  'GachaBanner.video': 'The movie behind the page. Null for a permanent banner.',
  'GachaRule.appliesToBanner': 'Whether a shipped banner uses the rule.',
  'Shop.name': 'Null for a shop the game has no page for.',
  'Shop.goods': 'By priority. The game moves locked and sold-out goods to the end.',
  'ShopGoods.cost': 'The shipped price. The server sends the current one.',
  'ShopGoods.limit': 'How often a player can buy it per period. Null without a limit.',
  'ShopGoods.start': 'Authored start. The server decides what is on sale.',
  'ShopGoods.end': 'Authored end. The server decides what is on sale.',
  'ShopGoods.requirement': 'What a player needs before the purchase.',
  'Activity.featureKey': 'Key of the panel that explains the activity, see `fetchFeatures()`.',
  'Activity.tasks': 'The tasks in their groups. Empty for an activity without tasks.',
  'Activity.signIn': 'The days of a sign-in activity. Empty for the others.',
  'Activity.multiplier': 'Set on the activity that multiplies rewards.',
  'ActivityTaskGroup.resetDays': 'Days until the tasks start again. Null when they do not.',
  'ActivityTask.rewardsShownOnly': 'Whether the page shows the rewards without a claim button.',
  'BattlePass.start': 'Authored start. The server decides when a pass runs.',
  'BattlePass.end': 'Authored end. The server decides when a pass runs.',
  'ScarletGambitRound.goal': 'Points needed to win the round.',
  'ScarletGambitRound.bonus': 'What a won round pays.',
  'ScarletGambitJoker.buyPrice': 'By edition: Normal, Foil, Holographic, Polychrome and Negative.',
  'ScarletGambitJoker.sellPrice': 'By edition: Normal, Foil, Holographic, Polychrome and Negative.',
  'CoffeeGame.unused': 'Shipped texts the game never shows.',
  'CoffeeOrder.timeLimit': 'Milliseconds the customer waits.',
  'CoffeeStageRankRewards.s':
    'Named as in the game tables. Which star count earns it is not known.',
  'Memento.unlockTalent': 'The talent that unlocks it. Null for one without a lock.',
  'MementoEffect.trigger': 'The installed game has no names for the triggers.',
  'WantedCatalyst.name': 'Null for one Catalyst whose texts are not installed.',
  'WantedCatalyst.tags': 'The card in the game shows the first two.',
  'WantedCatalyst.sources': 'The Catalysts it comes from.',
  'WantedCatalyst.usedIn': 'The Catalysts it leads to.',
  'WantedSilvercraft.attributes':
    'What the panel lists. The server sends the values, so there are none here.',
  'WantedSilvercraft.levels': 'Its level per entry of the Wanted Poster modes.',
  'WantedSilvercraftSkill.translated': 'Whether the skill text exists in every language.',
  'Adventure.eventIds': 'Events that open the adventure, see `fetchAdventureEvents()`.',
  'AdventureLine.player': 'Whether the player speaks.',
  'AdventureOption.failureNodeId': 'What follows a failure. The server decides the outcome.',
  'AdventureOption.costIds': 'Ids of a table the client does not have.',
  'AdventureOption.awardIds': 'Ids of a table the client does not have.',
  'PrivilegeCard.name': 'Null for four cards without an installed presentation.',
  'PrivilegeCard.translated':
    'Whether the texts exist in every language, null for a card without texts.',
};
