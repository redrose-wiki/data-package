/** One hour, in milliseconds. */
const DEFAULT_TTL_MS = 60 * 60 * 1000;

/** Entries kept before the oldest one is evicted. */
const DEFAULT_MAX_ENTRIES = 512;

/**
 * Options accepted by {@link DataCache}.
 */
export interface DataCacheOptions {
  /**
   * How long a config stays cached, in milliseconds.
   *
   * @defaultValue One hour. The data only changes when the game does.
   */
  ttlMs?: number;

  /**
   * How many configs are kept before the least recently loaded one is dropped.
   *
   * @defaultValue 512
   */
  maxEntries?: number;
}

/**
 * Per-call options accepted by every data client method.
 */
export interface LoadOptions {
  /** Re-fetch the config even when a fresh copy is cached. */
  force?: boolean;
}

interface Entry<T> {
  value: Promise<T>;
  /** Timestamp the entry stops being served at. */
  expires: number;
}

/**
 * In-memory cache of parsed configs, shared across requests.
 */
export class DataCache {
  readonly #ttlMs: number;

  readonly #maxEntries: number;

  readonly #entries = new Map<string, Entry<unknown>>();

  constructor(options: DataCacheOptions = {}) {
    this.#ttlMs = options.ttlMs ?? DEFAULT_TTL_MS;
    this.#maxEntries = options.maxEntries ?? DEFAULT_MAX_ENTRIES;
  }

  /** Number of entries currently held. */
  get size(): number {
    return this.#entries.size;
  }

  /**
   * Resolve a key from the cache, loading it when no fresh entry exists.
   */
  load<T>(key: string, loader: () => Promise<T>, options: LoadOptions = {}): Promise<T> {
    const cached = this.#entries.get(key);
    if (cached && !options.force && cached.expires > Date.now()) {
      return cached.value as Promise<T>;
    }

    const value = loader().catch((error: unknown) => {
      if (this.#entries.get(key)?.value === value) this.#entries.delete(key);
      throw error;
    });

    this.#entries.delete(key);
    this.#entries.set(key, { value, expires: Date.now() + this.#ttlMs });
    this.#evict();

    return value;
  }

  /** Drop one entry. */
  delete(key: string): void {
    this.#entries.delete(key);
  }

  /** Drop every entry. */
  clear(): void {
    this.#entries.clear();
  }

  #evict(): void {
    while (this.#entries.size > this.#maxEntries) {
      const oldest = this.#entries.keys().next();
      if (oldest.done) return;

      this.#entries.delete(oldest.value);
    }
  }
}
