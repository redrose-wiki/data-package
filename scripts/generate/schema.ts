import { SHARED_TYPES } from './config.js';
import type { Scope, ValueKinds } from './config.js';
import type { JsonObject, JsonValue } from './source.js';

/** Observed usage of a single value slot, across every record of a target. */
interface ValueStats {
  /** Records in which the slot was filled at all. */
  present: number;
  nulls: number;
  booleans: number;
  numbers: number;
  strings: number;
  objects: number;
  arrays: number;
  /** Path the slot's object values were recorded under, if any. */
  objectPath: string | null;
  /** Usage of the array elements, when the slot held arrays. */
  elements: ValueStats | null;
}

/** Every object observed at one path within a target. */
interface PathShape {
  path: string;
  /** Property names, in the order they were first seen. */
  keys: string[];
  /** Objects observed at this path. */
  count: number;
  props: Map<string, ValueStats>;
  /** Whether the objects are keyed by dynamic names rather than fixed ones. */
  dictionary: boolean;
  /** Usage of the values, when the objects are dictionaries. */
  values: ValueStats | null;
}

/** A property of a resolved type. */
export interface ResolvedProp {
  name: string;
  /** Whether the property is missing from some records. */
  optional: boolean;
  value: ResolvedValue;
}

/** Everything a value slot was observed to hold. */
export interface ResolvedValue {
  nullable: boolean;
  booleans: boolean;
  numbers: boolean;
  strings: boolean;
  object: TypeRef | null;
  /** Element type, when the slot held arrays. */
  elements: ResolvedValue | null;
  /** Whether the slot was ever filled. */
  empty: boolean;
}

/** Reference to a shared type, a generated one, or an inline record. */
export type TypeRef =
  | { kind: 'shared'; name: string }
  | { kind: 'generated'; id: string }
  | { kind: 'dictionary'; values: ResolvedValue };

/** An object type to generate, merged from every path it was observed at. */
export interface ResolvedType {
  /** Stable identity, equal to the representative path of the merged group. */
  id: string;
  /** Every path the type was observed at. */
  paths: string[];
  props: ResolvedProp[];
}

/** The type graph of one target. */
export interface Schema {
  /** Identity of the target's top-level type. */
  rootId: string;
  /** Name of the shared type the records match, when they match one. */
  rootShared: string | null;
  /** Value type of the records, when the target's root is a dictionary. */
  rootDictionary: ResolvedValue | null;
  types: Map<string, ResolvedType>;
}

/** A shape that nearly, but not exactly, matches a shared type. */
export interface SharedNearMiss {
  path: string;
  signature: string;
  sharedName: string;
  sharedSignature: string;
}

const ROOT_PATH = '';

function newStats(): ValueStats {
  return {
    present: 0,
    nulls: 0,
    booleans: 0,
    numbers: 0,
    strings: 0,
    objects: 0,
    arrays: 0,
    objectPath: null,
    elements: null,
  };
}

function signatureOf(keys: Iterable<string>): string {
  return [...keys].sort().join(',');
}

function sharedTypes(scope: Scope): typeof SHARED_TYPES {
  return SHARED_TYPES.filter((shared) => shared.scope === undefined || shared.scope === scope);
}

function matchShared(shape: PathShape, scope: Scope): string | null {
  const signature = signatureOf(shape.keys);

  const kinds = new Map<string, ValueKinds>();
  for (const [key, stats] of shape.props) {
    kinds.set(key, {
      strings: stats.strings > 0,
      numbers: stats.numbers > 0 || stats.booleans > 0,
      arrays: stats.arrays > 0,
      objects: stats.objects > 0,
    });
  }

  for (const shared of sharedTypes(scope)) {
    if (shared.signature === signature) return shared.name;
    if (shared.match?.(shape.keys, kinds, shape.path)) return shared.name;
  }

  return null;
}

/** Whether a path lies inside the objects at another path. */
function isInside(path: string, parent: string): boolean {
  return (
    path.length > parent.length && path.startsWith(parent) && '.[{'.includes(path[parent.length]!)
  );
}

class DisjointSet {
  private readonly parents = new Map<string, string>();

  find(value: string): string {
    const parent = this.parents.get(value);
    if (parent === undefined) {
      this.parents.set(value, value);
      return value;
    }
    if (parent === value) return value;

    const root = this.find(parent);
    this.parents.set(value, root);
    return root;
  }

  /** Merge two sets, reporting whether they were distinct beforehand. */
  union(a: string, b: string): boolean {
    const rootA = this.find(a);
    const rootB = this.find(b);
    if (rootA === rootB) return false;

    this.parents.set(rootB, rootA);
    return true;
  }
}

/**
 * Record every object of a target under the path it occurs at.
 */
function collectShapes(
  records: Iterable<JsonValue>,
  dictionaries: ReadonlySet<string>,
  omit: ReadonlySet<string>,
): Map<string, PathShape> {
  const shapes = new Map<string, PathShape>();

  const shapeAt = (path: string): PathShape => {
    let shape = shapes.get(path);
    if (!shape) {
      shape = {
        path,
        keys: [],
        count: 0,
        props: new Map(),
        dictionary: dictionaries.has(path),
        values: null,
      };
      shapes.set(path, shape);
    }
    return shape;
  };

  const classify = (stats: ValueStats, value: JsonValue, path: string): void => {
    if (value === null) stats.nulls++;
    else if (typeof value === 'boolean') stats.booleans++;
    else if (typeof value === 'number') stats.numbers++;
    else if (typeof value === 'string') stats.strings++;
    else if (Array.isArray(value)) {
      stats.arrays++;
      stats.elements ??= newStats();
      for (const item of value) {
        stats.elements.present++;
        classify(stats.elements, item, `${path}[]`);
      }
    } else {
      stats.objects++;
      stats.objectPath = path;
      walk(value, path);
    }
  };

  const walk = (record: JsonObject, path: string): void => {
    const shape = shapeAt(path);
    shape.count++;

    if (shape.dictionary) {
      shape.values ??= newStats();
      for (const value of Object.values(record)) {
        shape.values.present++;
        classify(shape.values, value, `${path}{}`);
      }
      return;
    }

    for (const [key, value] of Object.entries(record)) {
      if (omit.has(`${path}.${key}`)) continue;

      let stats = shape.props.get(key);
      if (!stats) {
        stats = newStats();
        shape.props.set(key, stats);
        shape.keys.push(key);
      }
      stats.present++;
      classify(stats, value, `${path}.${key}`);
    }
  };

  for (const record of records) {
    if (record !== null && typeof record === 'object' && !Array.isArray(record)) {
      walk(record, ROOT_PATH);
    }
  }

  return shapes;
}

/**
 * Merge the paths of a target into one group per distinct object type.
 *
 * Two paths end up in the same group when they hold the same set of
 * properties, or when a single property leads to both of them. Paths whose
 * properties hold different shared types, such as a plain and a rich name,
 * stay apart.
 */
function groupPaths(
  shapes: Map<string, PathShape>,
  fixed: ReadonlySet<string>,
  shared: ReadonlyMap<string, string>,
): DisjointSet {
  const groups = new DisjointSet();
  const local = [...shapes.keys()].filter((path) => !fixed.has(path));

  const members = (): Map<string, string[]> => {
    const byRoot = new Map<string, string[]>();
    for (const path of local) {
      const root = groups.find(path);
      const list = byRoot.get(root);
      if (list) list.push(path);
      else byRoot.set(root, [path]);
    }
    return byRoot;
  };

  const sharedProps = (paths: readonly string[]): Map<string, string> => {
    const names = new Map<string, string>();
    for (const path of paths) {
      for (const [key, stats] of shapes.get(path)!.props) {
        const name = stats.objectPath ? shared.get(stats.objectPath) : undefined;
        if (name) names.set(key, name);
      }
    }
    return names;
  };

  const compatible = (a: Map<string, string>, b: Map<string, string>): boolean =>
    [...a].every(([key, name]) => (b.get(key) ?? name) === name);

  for (let pass = 0; pass < 100; pass++) {
    let changed = false;

    const bySignature = new Map<string, string[]>();
    for (const [root, paths] of members()) {
      const keys = new Set<string>();
      for (const path of paths) for (const key of shapes.get(path)!.keys) keys.add(key);

      const signature = signatureOf(keys);
      const list = bySignature.get(signature);
      if (list) list.push(root);
      else bySignature.set(signature, [root]);
    }
    const current = members();
    for (const roots of bySignature.values()) {
      const merged: { root: string; props: Map<string, string> }[] = [];
      for (const root of roots) {
        const props = sharedProps(current.get(root)!);
        const match = merged.find((one) => compatible(one.props, props));
        if (match) {
          changed = groups.union(match.root, root) || changed;
          for (const [key, name] of props) match.props.set(key, name);
        } else merged.push({ root, props });
      }
    }

    for (const paths of members().values()) {
      const objectSlots = new Map<string, string[]>();
      const elementSlots = new Map<string, string[]>();

      const record = (slot: Map<string, string[]>, key: string, target: string): void => {
        const list = slot.get(key);
        if (list) list.push(target);
        else slot.set(key, [target]);
      };

      for (const path of paths) {
        for (const [key, stats] of shapes.get(path)!.props) {
          if (stats.objectPath && !fixed.has(stats.objectPath)) {
            record(objectSlots, key, stats.objectPath);
          }
          const elementPath = stats.elements?.objectPath;
          if (elementPath && !fixed.has(elementPath)) {
            record(elementSlots, key, elementPath);
          }
        }
      }

      for (const slot of [objectSlots, elementSlots]) {
        for (const targets of slot.values()) {
          for (const target of targets.slice(1)) {
            changed = groups.union(targets[0]!, target) || changed;
          }
        }
      }
    }

    if (!changed) break;
  }

  return groups;
}

function mergeStats(target: ValueStats, source: ValueStats): void {
  target.present += source.present;
  target.nulls += source.nulls;
  target.booleans += source.booleans;
  target.numbers += source.numbers;
  target.strings += source.strings;
  target.objects += source.objects;
  target.arrays += source.arrays;
  target.objectPath ??= source.objectPath;

  if (source.elements) {
    target.elements ??= newStats();
    mergeStats(target.elements, source.elements);
  }
}

function resolveValue(stats: ValueStats, refOf: (path: string) => TypeRef): ResolvedValue {
  return {
    nullable: stats.nulls > 0,
    booleans: stats.booleans > 0,
    numbers: stats.numbers > 0,
    strings: stats.strings > 0,
    object: stats.objectPath ? refOf(stats.objectPath) : null,
    elements: stats.elements ? resolveValue(stats.elements, refOf) : null,
    empty: stats.present === 0,
  };
}

/**
 * How a target's records deviate from plain object shapes.
 */
export interface InferOptions {
  /** Where the records come from, which selects the shared shapes they can match. */
  scope?: Scope;
  /** Paths whose objects are keyed by dynamic names. */
  dictionaries?: readonly string[];
  /** Paths of properties left out of the generated types. */
  omit?: readonly string[];
}

/**
 * Build the type graph of one target from its records.
 */
export function inferSchema(
  records: Iterable<JsonValue>,
  options: InferOptions = {},
): { schema: Schema; nearMisses: SharedNearMiss[]; sharedNulls: string[] } {
  const scope = options.scope ?? 'legacy';
  const dictionaries = options.dictionaries ?? [];
  const shapes = collectShapes(records, new Set(dictionaries), new Set(options.omit ?? []));

  const shared = new Map<string, string>();
  const nearMisses: SharedNearMiss[] = [];
  const sharedNulls: string[] = [];

  for (const [path, shape] of shapes) {
    if (shape.dictionary) continue;

    const name = matchShared(shape, scope);
    if (name) shared.set(path, name);
  }

  const sharedPaths = [...shared.keys()];
  for (const path of [...shapes.keys()]) {
    if (sharedPaths.some((parent) => isInside(path, parent))) {
      shapes.delete(path);
      shared.delete(path);
    }
  }

  for (const [path, shape] of shapes) {
    if (shape.dictionary) continue;

    const name = shared.get(path);
    if (name) {
      for (const [key, stats] of shape.props) {
        if (stats.nulls > 0) sharedNulls.push(`${path}.${key} (${name})`);
      }
      continue;
    }

    const signature = signatureOf(shape.keys);
    for (const candidate of sharedTypes(scope)) {
      if (!candidate.signature) continue;

      const keys = new Set(shape.keys);
      const sharedKeys = candidate.signature.split(',');
      const overlap = sharedKeys.filter((key) => keys.has(key)).length;
      const union = new Set([...keys, ...sharedKeys]).size;

      if (overlap > 0 && overlap / union >= 0.7) {
        nearMisses.push({
          path,
          signature,
          sharedName: candidate.name,
          sharedSignature: candidate.signature,
        });
      }
    }
  }

  const fixed = new Set([...shared.keys(), ...dictionaries]);
  const groups = groupPaths(shapes, fixed, shared);

  const refOf = (path: string): TypeRef => {
    const name = shared.get(path);
    if (name) return { kind: 'shared', name };

    const shape = shapes.get(path);
    if (shape?.dictionary) {
      const values = shape.values ?? newStats();
      return { kind: 'dictionary', values: resolveValue(values, refOf) };
    }

    return { kind: 'generated', id: groups.find(path) };
  };

  const byRoot = new Map<string, string[]>();
  for (const path of shapes.keys()) {
    if (fixed.has(path)) continue;

    const root = groups.find(path);
    const list = byRoot.get(root);
    if (list) list.push(path);
    else byRoot.set(root, [path]);
  }

  const types = new Map<string, ResolvedType>();
  for (const [root, paths] of byRoot) {
    const keys: string[] = [];
    const props = new Map<string, ValueStats>();
    let count = 0;

    for (const path of paths) {
      const shape = shapes.get(path)!;
      count += shape.count;

      for (const key of shape.keys) {
        let stats = props.get(key);
        if (!stats) {
          stats = newStats();
          props.set(key, stats);
          keys.push(key);
        }
        mergeStats(stats, shape.props.get(key)!);
      }
    }

    types.set(root, {
      id: root,
      paths: paths.sort(),
      props: keys.map((key) => {
        const stats = props.get(key)!;
        return {
          name: key,
          optional: stats.present < count,
          value: resolveValue(stats, refOf),
        };
      }),
    });
  }

  const rootRef = refOf(ROOT_PATH);
  const schema: Schema = {
    rootId: groups.find(ROOT_PATH),
    rootShared: rootRef.kind === 'shared' ? rootRef.name : null,
    rootDictionary: rootRef.kind === 'dictionary' ? rootRef.values : null,
    types,
  };

  return { schema, nearMisses, sharedNulls };
}
