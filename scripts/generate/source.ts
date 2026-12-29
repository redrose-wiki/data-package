import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

import { FILES_SERVER_URL } from '../../src/constants.js';
import { GROUPED_ROOT } from './config.js';

/** Any value representable in JSON. */
export type JsonValue = null | boolean | number | string | JsonValue[] | JsonObject;

/** A JSON object. */
export interface JsonObject {
  [key: string]: JsonValue;
}

/**
 * Reads grouped configs from a local sp-dumper output, from the file server
 * that mirrors it, or from the `data/` directory of a local Ashley run.
 */
export interface DataSource {
  /** Human-readable origin, for the run report. */
  readonly origin: string;

  /** Read one JSON file, by its path under `grouped/`. */
  readJson(path: string): Promise<JsonValue>;

  /** List the `.json` files of a directory, by its path under `grouped/`. */
  listJson(path: string): Promise<string[]>;
}

interface RemoteEntry {
  name: string;
  is_dir: boolean;
}

const CONCURRENCY = 32;

/**
 * Map over items with a bounded number of requests in flight.
 */
export async function mapConcurrent<T, R>(
  items: readonly T[],
  map: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;

  const worker = async (): Promise<void> => {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await map(items[index]!);
    }
  };

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, worker));
  return results;
}

/**
 * Reads a local directory that holds `grouped/`.
 */
export class LocalSource implements DataSource {
  readonly origin: string;

  readonly #root: string;

  constructor(dataDir: string) {
    this.origin = dataDir;
    this.#root = join(dataDir, GROUPED_ROOT);
  }

  async readJson(path: string): Promise<JsonValue> {
    const file = join(this.#root, path);

    try {
      return JSON.parse(await readFile(file, 'utf8')) as JsonValue;
    } catch (error) {
      throw new Error(`Reading ${file} failed.`, { cause: error });
    }
  }

  async listJson(path: string): Promise<string[]> {
    const entries = await readdir(join(this.#root, path), { withFileTypes: true });

    return entries
      .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
      .map((entry) => entry.name)
      .sort();
  }
}

/**
 * Reads the Red Rose Files server, for runs without a local dump.
 */
export class RemoteSource implements DataSource {
  readonly origin = FILES_SERVER_URL;

  async readJson(path: string): Promise<JsonValue> {
    const url = `${FILES_SERVER_URL}/d/${GROUPED_ROOT}/${path}`;
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`GET ${url} failed: ${response.status} ${response.statusText}`);
    }

    return (await response.json()) as JsonValue;
  }

  async listJson(path: string): Promise<string[]> {
    const url = `${FILES_SERVER_URL}/api/fs/list`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: `/${GROUPED_ROOT}/${path}`, refresh: false, page: 1 }),
    });
    if (!response.ok) {
      throw new Error(`POST ${url} failed: ${response.status} ${response.statusText}`);
    }

    const payload = (await response.json()) as {
      code: number;
      message: string;
      data: { content: RemoteEntry[] | null } | null;
    };
    if (payload.code !== 200) {
      throw new Error(`Listing /${path} failed: ${payload.code} ${payload.message}`);
    }

    return (payload.data?.content ?? [])
      .filter((entry) => !entry.is_dir && entry.name.endsWith('.json'))
      .map((entry) => entry.name)
      .sort();
  }
}
