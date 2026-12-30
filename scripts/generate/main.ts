import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { format, resolveConfig } from 'prettier';

import {
  CLIENT_FILE,
  DEFAULT_DATA_DIR,
  DEFAULT_RELEASE_DIR,
  GROUPED_ROOT,
  PROP_NOTES,
  PROP_TYPES,
  SHARED_MODULE,
  TARGETS,
  TYPES_DIR,
} from './config.js';
import type { EntitiesTarget, Target, VariantsTarget } from './config.js';
import { assignNames, emitClient, emitModule, emitTypesIndex } from './emit.js';
import type { EmittedSchema, PreparedTarget } from './emit.js';
import { pascalCase, singularize } from './naming.js';
import { inferSchema } from './schema.js';
import type { InferOptions } from './schema.js';
import { LocalSource, RemoteSource, mapConcurrent } from './source.js';
import type { DataSource, JsonValue } from './source.js';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const ENTITY_FILE = /^\d+\.json$/;

const warnings: string[] = [];
const usedNotes = new Set<string>();
const usedPropTypes = new Set<string>();

function asArray(value: JsonValue, path: string): JsonValue[] {
  if (!Array.isArray(value)) throw new Error(`Expected grouped/${path} to hold an array.`);

  return value;
}

/**
 * Read every record a target's types are inferred from.
 */
async function readEntities(source: DataSource, target: EntitiesTarget): Promise<JsonValue[]> {
  const { named } = target;
  const names = (await source.listJson(target.path)).filter((name) =>
    named ? !named.exclude.includes(name) : ENTITY_FILE.test(name),
  );

  return mapConcurrent(names, (name) => source.readJson(`${target.path}/${name}`));
}

/**
 * Names of a variants target's files, without the `.json` extension.
 */
async function readVariantNames(source: DataSource, target: VariantsTarget): Promise<string[]> {
  const excluded = new Set(target.exclude ?? []);

  return (await source.listJson(target.path))
    .filter((name) => !excluded.has(name))
    .map((name) => name.slice(0, -'.json'.length));
}

/**
 * Infer and name one type graph.
 */
function prepareSchema(
  typeName: string,
  origin: string,
  records: readonly JsonValue[],
  taken: Set<string>,
  options?: InferOptions,
): EmittedSchema {
  const { schema, nearMisses, sharedNulls } = inferSchema(records, options);
  const { names, collisions } = assignNames(schema, typeName, taken);

  for (const collision of collisions) warnings.push(`${typeName}: ${collision}`);
  for (const path of sharedNulls) {
    warnings.push(`${typeName}${path} is null in some records, but matched a shared type.`);
  }
  for (const miss of nearMisses) {
    warnings.push(
      `${typeName}${miss.path} nearly matches shared ${miss.sharedName}: ` +
        `has [${miss.signature}], expected [${miss.sharedSignature}].`,
    );
  }

  for (const [id, type] of schema.types) {
    const name = names.get(id)!;
    if (type.paths.length > 1) {
      warnings.push(`${name} merges ${type.paths.map((path) => path || '<root>').join(', ')}.`);
    }

    for (const prop of type.props) {
      if (PROP_NOTES[`${name}.${prop.name}`]) usedNotes.add(`${name}.${prop.name}`);
      if (PROP_TYPES[`${name}.${prop.name}`]) usedPropTypes.add(`${name}.${prop.name}`);

      const { value } = prop;
      const typed = value.booleans || value.numbers || value.strings || value.object !== null;
      if (value.nullable && !typed && !value.elements) {
        warnings.push(`${name}.${prop.name} is null in every record; typed as \`null\`.`);
      }
      if (value.elements?.empty) {
        warnings.push(`${name}.${prop.name} is always empty; typed as \`readonly unknown[]\`.`);
      }
    }
  }

  return { typeName, origin, schema, names };
}

/**
 * Read a target and turn it into declarations ready to be written out.
 */
async function prepare(
  source: DataSource,
  target: Target,
  taken: Set<string>,
): Promise<PreparedTarget> {
  const base = `${GROUPED_ROOT}/${target.path}`;

  if (target.kind === 'variants') {
    const variants = await readVariantNames(source, target);
    const schemas: EmittedSchema[] = [];

    for (const variant of variants) {
      const path = `${target.path}/${variant}.json`;
      const records = asArray(await source.readJson(path), path);
      const typeName = pascalCase(singularize(variant)) + target.suffix;

      schemas.push(
        prepareSchema(typeName, `One entry of \`${GROUPED_ROOT}/${path}\`.`, records, taken, {
          scope: target.scope,
          omit: target.omit,
        }),
      );
    }

    const union = variants.map((variant) => `'${variant}'`).join(' | ');
    const fields = variants
      .map((variant, index) => `  readonly ${variant}: readonly ${schemas[index]!.typeName}[];`)
      .join('\n');

    return {
      target,
      schemas,
      extras: [
        `/** Every marker layer of \`${base}\`. */\nexport type ${target.unionName} = ${union};`,
        `/** Markers of every layer, keyed by layer name. */\n` +
          `export interface ${target.mapName} {\n${fields}\n}`,
      ],
      clientTypes: [
        { name: target.unionName, module: target.module },
        { name: target.mapName, module: target.module },
      ],
    };
  }

  const records =
    target.kind === 'entities'
      ? await readEntities(source, target)
      : target.kind === 'list'
        ? asArray(await source.readJson(target.path), target.path)
        : [await source.readJson(target.path)];

  const origin =
    target.kind === 'entities'
      ? `A single \`${base}/<id>.json\` config.`
      : target.kind === 'list'
        ? `One entry of \`${base}\`.`
        : `The \`${base}\` config.`;

  const schema = prepareSchema(target.typeName, origin, records, taken, {
    scope: target.scope,
    dictionaries: 'dictionaries' in target ? target.dictionaries : undefined,
    omit: target.omit,
  });

  const module = schema.schema.rootShared ? SHARED_MODULE : target.module;
  const name = schema.schema.rootShared ?? target.typeName;

  if (schema.schema.rootShared && schema.schema.types.size > 0) {
    warnings.push(
      `${target.path} matches shared ${schema.schema.rootShared}; ` +
        `${schema.schema.types.size} nested shape(s) were dropped.`,
    );
  }

  return {
    target,
    schemas: [schema],
    extras: [],
    clientTypes: [{ name, module }],
  };
}

async function write(file: string, source: string): Promise<void> {
  const path = join(ROOT, file);
  const options = (await resolveConfig(path)) ?? {};

  await writeFile(path, await format(source, { ...options, filepath: path }));
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      remote: { type: 'boolean', default: false },
      data: { type: 'string', default: DEFAULT_DATA_DIR },
      release: { type: 'string', default: DEFAULT_RELEASE_DIR },
    },
  });

  if (!values.remote && !values.data) {
    throw new Error('Pass --data <dir> or --remote for the groups read from Red Rose Files.');
  }
  if (!values.release) {
    throw new Error('Pass --release <dir>, the data/ directory of an Ashley run.');
  }

  const legacy: DataSource = values.remote ? new RemoteSource() : new LocalSource(values.data!);
  const release: DataSource = new LocalSource(values.release);
  console.log(`Reading ${legacy.origin}\nReading ${release.origin}\n`);

  const taken = new Set<string>();
  const prepared: PreparedTarget[] = [];

  for (const target of TARGETS) {
    const source = target.scope === 'release' ? release : legacy;
    const result = await prepare(source, target, taken);
    prepared.push(result);

    const types = result.schemas.reduce((total, one) => total + one.schema.types.size, 0);
    const names = result.schemas.map((one) => one.typeName);
    console.log(
      `${target.path.padEnd(32)} ${String(types).padStart(3)} types  ` +
        `${names.length > 3 ? `${names.length} variants` : names.join(', ')}`,
    );
  }

  const modules = [...new Set(prepared.map((one) => one.target.module))];

  const typesDir = join(ROOT, TYPES_DIR);
  for (const name of await readdir(typesDir).catch(() => [])) {
    if (name !== `${SHARED_MODULE}.ts`) await rm(join(typesDir, name), { force: true });
  }
  await mkdir(typesDir, { recursive: true });

  for (const module of modules) {
    const targets = prepared.filter((one) => one.target.module === module);
    await write(`${TYPES_DIR}/${module}.ts`, emitModule(targets));
  }
  await write(`${TYPES_DIR}/index.ts`, emitTypesIndex(modules));
  await write(CLIENT_FILE, emitClient(prepared));

  console.log(`\nWrote ${modules.length} type module(s), a barrel and ${CLIENT_FILE}.`);

  for (const key of Object.keys(PROP_NOTES)) {
    if (!usedNotes.has(key)) warnings.push(`PROP_NOTES['${key}'] matched no property.`);
  }
  for (const key of Object.keys(PROP_TYPES)) {
    if (!usedPropTypes.has(key)) warnings.push(`PROP_TYPES['${key}'] matched no property.`);
  }

  if (warnings.length > 0) {
    console.log(`\n${warnings.length} note(s):`);
    for (const warning of warnings) console.log(`  ${warning}`);
  }
}

await main();
