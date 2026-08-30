import { LOCALES } from '../../src/constants.js';

/**
 * Location of the local sp-dumper output, mirroring the file server.
 *
 * Set by `--data <dir>` or the `SP_DUMPER_OUTPUT` environment variable.
 */
export const DEFAULT_DATA_DIR = process.env.SP_DUMPER_OUTPUT;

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
  signature?: string;
  match?: (keys: readonly string[]) => boolean;
}

const LOCALE_KEYS: readonly string[] = LOCALES;
const VOICE_LANGUAGE_KEYS = ['zh', 'en', 'ja', 'ko'] as const;

export const SHARED_TYPES: readonly SharedType[] = [
  { name: 'VoiceAsset', signature: 'duration,path' },
  {
    name: 'VoiceLanguages',
    match: (keys) =>
      keys.length > 0 && keys.every((key) => VOICE_LANGUAGE_KEYS.includes(key as never)),
  },
  {
    name: 'LocalizedText',
    match: (keys) => keys.length > 0 && keys.every((key) => LOCALE_KEYS.includes(key)),
  },
  { name: 'NamedValue', signature: 'name,value' },
  { name: 'Vector2', signature: 'x,y' },
  { name: 'Vector3', signature: 'x,y,z' },
  { name: 'BattlePosition', signature: 'description,icon,id,name' },
  { name: 'Identity', signature: 'description,icon,id,name,rich_name,white_icon' },
  { name: 'ElementSummary', signature: 'color,icon,id,name' },
  { name: 'IdentitySummary', signature: 'icon,id,name' },
  { name: 'EntityRef', signature: 'icon,id,name,rarity' },
  { name: 'AttributeLabel', signature: 'icon,name,percentage' },
  { name: 'AttributeValue', signature: 'attribute,label,value' },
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
    path: 'characters',
    module: 'character',
    typeName: 'Character',
    method: 'fetchCharacter',
    doc: 'Fetch one character, with skills, talents, ascension and level curve.',
    omit: ['.skills[].upgrade_costs'],
  },
  {
    kind: 'list',
    path: 'characters/index.json',
    module: 'character',
    typeName: 'CharacterSummary',
    method: 'fetchCharacterIndex',
    doc: 'Fetch the character roster summaries, everything the list page needs.',
  },
  {
    kind: 'list',
    path: 'characters/battle_positions.json',
    module: 'character',
    typeName: 'BattlePosition',
    method: 'fetchBattlePositions',
    doc: 'Fetch the five combat roles, with their icons and descriptions.',
  },
  {
    kind: 'list',
    path: 'characters/elements.json',
    module: 'character',
    typeName: 'Element',
    method: 'fetchElements',
    doc: 'Fetch every Reactor attribute, with its color, icons and description.',
  },
  {
    kind: 'entities',
    path: 'items',
    module: 'item',
    typeName: 'Item',
    method: 'fetchItem',
    doc: 'Fetch one item, with its descriptions and usage information.',
  },
  {
    kind: 'list',
    path: 'items/index.json',
    module: 'item',
    typeName: 'ItemSummary',
    method: 'fetchItemIndex',
    doc: 'Fetch the item catalog summaries.',
  },
  {
    kind: 'entities',
    path: 'food',
    module: 'food',
    typeName: 'Food',
    method: 'fetchFood',
    doc: 'Fetch one food item, with its description, effect and source.',
  },
  {
    kind: 'list',
    path: 'food/index.json',
    module: 'food',
    typeName: 'FoodSummary',
    method: 'fetchFoodIndex',
    doc: 'Fetch the complete food catalog with descriptions, effects and sources.',
  },
  {
    kind: 'entities',
    path: 'motives',
    module: 'motive',
    typeName: 'Motive',
    method: 'fetchMotive',
    doc: 'Fetch one motive, with its effects and progression.',
    omit: ['.signature_effect'],
  },
  {
    kind: 'list',
    path: 'motives/index.json',
    module: 'motive',
    typeName: 'MotiveSummary',
    method: 'fetchMotiveIndex',
    doc: 'Fetch the motive summaries.',
  },
  {
    kind: 'entities',
    path: 'main_equipment',
    module: 'epiphany',
    typeName: 'Epiphany',
    method: 'fetchEpiphany',
    doc: 'Fetch one Epiphany, with its Epiphany Effect, stat track and Addendum lore.',
  },
  {
    kind: 'list',
    path: 'main_equipment/index.json',
    module: 'epiphany',
    typeName: 'EpiphanySummary',
    method: 'fetchEpiphanyIndex',
    doc: 'Fetch the Epiphany summaries, everything the catalog filters on.',
  },
  {
    kind: 'list',
    path: 'main_equipment/addendums.json',
    module: 'epiphany',
    typeName: 'Addendum',
    method: 'fetchAddendums',
    doc: 'Fetch every Addendum definition, shared by all Epiphanies.',
  },
  {
    kind: 'entities',
    path: 'sub_equipment',
    module: 'implement',
    typeName: 'Implement',
    method: 'fetchImplement',
    doc: 'Fetch one Implement copy, with its stats already resolved for that rarity and level.',
  },
  {
    kind: 'list',
    path: 'sub_equipment/index.json',
    module: 'implement',
    typeName: 'ImplementSummary',
    method: 'fetchImplementIndex',
    doc: 'Fetch every Implement copy: 16 sets x 4 slots x 5 rarities x 5 levels.',
  },
  {
    kind: 'list',
    path: 'sub_equipment/attribute_groups.json',
    module: 'implement',
    typeName: 'ImplementAttributeGroup',
    method: 'fetchImplementAttributeGroups',
    doc: 'Fetch the stat template of every set and slot, before rarity and level scaling.',
  },
  {
    kind: 'list',
    path: 'sub_equipment/attribute_scales.json',
    module: 'implement',
    typeName: 'ImplementAttributeScale',
    method: 'fetchImplementAttributeScales',
    doc: 'Fetch the permyriad scale of every rarity and level, keyed by scale id.',
  },
  {
    kind: 'entities',
    path: 'equipment_suits',
    module: 'implement',
    typeName: 'ImplementSet',
    method: 'fetchImplementSet',
    doc: 'Fetch one Implement set, with its Set Effect, flavour text and four pieces.',
  },
  {
    kind: 'list',
    path: 'equipment_suits/index.json',
    module: 'implement',
    typeName: 'ImplementSetSummary',
    method: 'fetchImplementSetIndex',
    doc: 'Fetch the 16 Implement sets with the canonical piece of each slot.',
  },
  {
    kind: 'entities',
    path: 'gems',
    module: 'catalyst',
    typeName: 'Catalyst',
    method: 'fetchCatalyst',
    doc: 'Fetch one Catalyst, with its effect, Reactor attribute and recommended characters.',
  },
  {
    kind: 'list',
    path: 'gems/index.json',
    module: 'catalyst',
    typeName: 'CatalystSummary',
    method: 'fetchCatalystIndex',
    doc: 'Fetch the Catalyst summaries.',
  },
  {
    kind: 'object',
    path: 'gems/config.json',
    module: 'catalyst',
    typeName: 'CatalystConfig',
    method: 'fetchCatalystConfig',
    doc: 'Fetch the Reactor Power economy: slot costs and the limit per Crisis Level.',
  },
  {
    kind: 'list',
    path: 'gems/recommendations.json',
    module: 'catalyst',
    typeName: 'CatalystRecommendation',
    method: 'fetchCatalystRecommendations',
    doc: "Fetch the game's own Quick Equip picks, per character.",
  },
  {
    kind: 'entities',
    path: 'silver_creatures',
    module: 'silvercraft',
    typeName: 'Silvercraft',
    method: 'fetchSilvercraft',
    doc: 'Fetch one Silvercraft, with its skill, deployment levels and item grades.',
  },
  {
    kind: 'list',
    path: 'silver_creatures/index.json',
    module: 'silvercraft',
    typeName: 'SilvercraftSummary',
    method: 'fetchSilvercraftIndex',
    doc: 'Fetch the Silvercraft summaries, everything the catalog filters on.',
  },
  {
    kind: 'list',
    path: 'silver_creatures/attributes.json',
    module: 'silvercraft',
    typeName: 'SilvercraftAttribute',
    method: 'fetchSilvercraftAttributes',
    doc: "Fetch the attributes a Silvercraft is shown with, in the panel's own order.",
  },
  {
    kind: 'list',
    path: 'silver_creatures/attribute_ladder.json',
    module: 'silvercraft',
    typeName: 'SilvercraftLadderStep',
    method: 'fetchSilvercraftLadder',
    doc: 'Fetch the Grade x Level ladder every Silvercraft is scaled by.',
  },
  {
    kind: 'list',
    path: 'achievements/index.json',
    module: 'achievement',
    typeName: 'AchievementSummary',
    method: 'fetchAchievementIndex',
    doc: 'Fetch every achievement: name, description, medal, visibility and reward.',
  },
  {
    kind: 'list',
    path: 'achievements/groups.json',
    module: 'achievement',
    typeName: 'AchievementGroup',
    method: 'fetchAchievementGroups',
    doc: 'Fetch the 20 achievement groups, each with the tab it sits under.',
  },
  {
    kind: 'list',
    path: 'recipes/index.json',
    module: 'recipe',
    typeName: 'RecipeSummary',
    method: 'fetchRecipeIndex',
    doc: 'Fetch every crafting recipe: its result, ingredient item ids and cost.',
  },
  {
    kind: 'list',
    path: 'recipes/types.json',
    module: 'recipe',
    typeName: 'RecipeType',
    method: 'fetchRecipeTypes',
    doc: "Fetch the game's own crafting tabs, with their names and icons.",
  },
  {
    kind: 'list',
    path: 'guides/features.json',
    module: 'guide',
    typeName: 'Feature',
    method: 'fetchFeatures',
    doc: "Fetch the game's own rules panels, keyed by feature.",
  },
  {
    kind: 'entities',
    path: 'monsters',
    module: 'monster',
    typeName: 'Monster',
    method: 'fetchMonster',
    doc: 'Fetch one monster: its localized name and icon, and nothing more.',
  },
  {
    kind: 'list',
    path: 'monsters/index.json',
    module: 'monster',
    typeName: 'MonsterSummary',
    method: 'fetchMonsterIndex',
    doc: 'Fetch the bestiary summaries.',
  },
  {
    kind: 'list',
    path: 'monsters/exposures.json',
    module: 'monster',
    typeName: 'Exposure',
    method: 'fetchExposures',
    doc: 'Fetch the Expose targets: organization, danger, personalities and bounty.',
  },
  {
    kind: 'entities',
    path: 'attributes',
    module: 'attribute',
    typeName: 'Attribute',
    method: 'fetchAttribute',
    doc: 'Fetch one attribute, with its label, icon, scaling and panel placement.',
  },
  {
    kind: 'list',
    path: 'attributes/index.json',
    module: 'attribute',
    typeName: 'AttributeSummary',
    method: 'fetchAttributeIndex',
    doc: 'Fetch the attribute summaries: engine name, label and scaling.',
  },
  {
    kind: 'object',
    path: 'map/world.json',
    module: 'map',
    typeName: 'WorldMap',
    method: 'fetchWorldMap',
    doc: 'Fetch the world map projection, tiles and regions.',
  },
  {
    kind: 'list',
    path: 'map/markers/index.json',
    module: 'map',
    typeName: 'MarkerLayerSummary',
    method: 'fetchMarkerLayers',
    doc: 'Fetch the marker layers with their counts.',
  },
  {
    kind: 'list',
    path: 'map/battlefield_rewards.json',
    module: 'map',
    typeName: 'BattlefieldRewardGroup',
    method: 'fetchBattlefieldRewards',
    doc: 'Fetch what each battlefield reward group pays out, by world level.',
  },
  {
    kind: 'variants',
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
];

/**
 * Names for generated types whose derived name reads poorly.
 *
 * Keyed by `<OwningTypeName>.<propertyName>`.
 */
export const TYPE_NAME_OVERRIDES: Readonly<Record<string, string>> = {
  'Implement.main_attributes': 'ImplementAttribute',
  'ImplementAttributeGroup.main_attributes': 'ImplementAttributeTemplate',
  'ImplementSet.bonuses': 'ImplementSetBonus',
};

/**
 * Types for generated properties the inference cannot narrow on its own.
 *
 * Keyed by `<TypeName>.<propertyName>`.
 */
export const PROP_TYPES: Readonly<Record<string, string>> = {
  'MarkerLayerSummary.layer': 'MarkerLayerName',
};

/**
 * Doc comments for generated properties whose meaning is not obvious.
 *
 * Keyed by `<TypeName>.<propertyName>`.
 */
export const PROP_NOTES: Readonly<Record<string, string>> = {
  'Character.playable':
    'Whether the character belongs on the roster; most entries in the group do not.',
  'Character.main_character': 'Whether this is one of the two Detective protagonists.',
  'CharacterSkill.description_values':
    'Values substituted into the `{0}`-style placeholders of `description`.',
  'CharacterSkillDetail.format': 'printf-style format string for every entry of `values`.',
  'CharacterLevelCurve.scale_max_hp':
    'Permyriad multiplier on `base_attributes.MAXHP`, at the highest ascension the level allows.',
  'CharacterLevelCurve.scale_attack':
    'Permyriad multiplier on `base_attributes.ATK`, at the highest ascension the level allows.',
  'CharacterLevelCurve.scale_defence':
    'Permyriad multiplier on `base_attributes.DEF`, at the highest ascension the level allows.',
  'Attribute.permyriad':
    'Whether the raw value is a permyriad percentage rather than a flat number.',
  'AttributeSummary.permyriad':
    'Whether the raw value is a permyriad percentage rather than a flat number.',
  'Attribute.display': 'Panels this attribute appears on, with its group and order inside each.',
  'WorldMap.projection': 'Conversion from world coordinates to pixels on the full map.',
  'PatrolMarker.reward_group_id':
    "Reward group of the marker's battlefield, resolved through `map/battlefield_rewards.json`.",
  'CharacterAffinity.social_identity':
    "The profile columns are misnamed at the source; these keys follow the game's own labels.",
  'Character.signature_motive_id': 'The Motive this character is the signature holder of.',
  'Character.models': 'Exported 3D models of this character, the `Default` skin first.',
  'CharacterModel.path': 'File server path of the `.glb`, ready for `assetUrl()`.',
  'CharacterModel.size': 'Size of the `.glb` in bytes.',
  'CharacterModel.animations': "Names of the glTF animations, the game's own `AN_*` sequences.",
  'CharacterAffinityIntel.unlock_level': 'Trust level that reveals this entry.',
  'CharacterAffinityVoiceLine.unlock_level': 'Trust level that unlocks this quote.',
  'Epiphany.level': 'Level the copy drops at; an Epiphany is never levelled up.',
  'EpiphanySummary.level': 'Level the copy drops at; an Epiphany is never levelled up.',
  'EpiphanySubAttribute.upgrades':
    'The six steps a substat is fed duplicate copies through, level 0 to 5.',
  'EpiphanyAddendum.backstory_supplement':
    "What this Addendum adds to this Epiphany's story; the definitions live in `addendums.json`.",
  'Addendum.weight': 'Relative roll weight inside `pool_id`.',
  'Addendum.pool_id': 'Roll pool: 1 is the common Addendums, 2 the Targeted ones.',
  'Addendum.character': 'The character a Targeted Addendum is written for.',
  'ImplementSummary.slot': 'Head, Neck, Secondary Weapon or Accessory, as 1 to 4.',
  'Implement.slot': 'Head, Neck, Secondary Weapon or Accessory, as 1 to 4.',
  'ImplementAttribute.scale':
    'Permyriad multiplier of this copy, resolved from `scale_id`, rarity and level.',
  'ImplementSetBonus.pieces': 'Pieces of the set the bonus needs; every set asks for all four.',
  'CatalystConfig.slot_costs': 'Reactor Power the first, second and third Catalyst cost.',
  'CatalystTag.score': 'How well the Catalyst matches a character carrying the same tag.',
  'CatalystRecommendation.priority': 'Order the Quick Equip table resolves characters in.',
  'Silvercraft.family': 'Product line the id block belongs to; the game binds no creature to one.',
  'SilvercraftSummary.family':
    'Product line the id block belongs to; the game binds no creature to one.',
  'Silvercraft.world_level_coefficient': 'Levels the Silvercraft gains per Crisis Level.',
  'Silvercraft.levels': 'Level it fights at per Crisis Level, already resolved.',
  'Silvercraft.grades': 'The five rarities it is held as an item at, lowest first.',
  'SilvercraftGrade.crafts_into': 'Two of this grade craft into one of the next.',
  'SilvercraftSkillPreview.label':
    'The line the game prints; `GetFakeSkillPreview` reads a localization id, not an attribute.',
  'SilvercraftLadderStep.grade': 'Item rarity of the copy, 1 to 5.',
  'AchievementSummary.group_id':
    'The group it belongs to; every achievement has one, unlike the category above it.',
  'AchievementGroup.category':
    'Tab the group sits under; the build leaves it unset on 8 of the 20 groups.',
  'RecipeSummary.type_id': 'Crafting tab, resolved through `recipes/types.json`.',
  'RecipeSummary.shortcut_group':
    'Chain the recipe belongs to; Craft Materials has 33 chains of three tiers.',
  'RecipeSummary.unlock_item_id': 'The item that teaches the recipe, when one exists.',
  'RecipeSummaryIngredient.item_ids': 'Items accepted for this slot; the player picks one.',
};
