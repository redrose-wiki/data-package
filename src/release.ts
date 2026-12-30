import { FilesServer } from './http.js';

/** How long the live release is taken as known, in milliseconds. */
const POINTER_TTL_MS = 60 * 1000;

const POINTER = 'current.json';

/** Content of `current.json`. */
interface ReleasePointer {
  readonly release: string;
}

/**
 * Server that holds the published Ashley releases.
 *
 * `current.json` names the live release. Its documents are under
 * `releases/<id>/` and never change. Images, recordings and movies are named
 * by their content and shared by all releases, so their URLs need no release.
 */
export class ReleaseServer {
  readonly #server: FilesServer;

  #current: string | undefined;

  #check: Promise<string> | undefined;

  #expires = 0;

  /**
   * @param baseUrl URL of the directory that holds `current.json`.
   */
  constructor(baseUrl: string) {
    this.#server = new FilesServer(baseUrl, '');
  }

  /** URL of the server, without a trailing slash. */
  get baseUrl(): string {
    return this.#server.baseUrl;
  }

  /**
   * Build the URL of a media file.
   *
   * @param file Path a document names, such as `images/<hash>.webp`.
   */
  mediaUrl(file: string): string {
    return this.#server.url(file);
  }

  /**
   * Resolve the id of the live release.
   *
   * The pointer is read again after a minute, so a new release or a rollback
   * takes effect without a restart. While it cannot be read, the last known
   * release stays in use.
   *
   * @throws {DataHttpError} When the pointer has never been read.
   */
  current(): Promise<string> {
    if (this.#check && this.#expires > Date.now()) return this.#check;

    this.#expires = Date.now() + POINTER_TTL_MS;
    this.#check = this.#read();

    return this.#check;
  }

  /**
   * Download one document of a release.
   *
   * @throws {DataHttpError} When the request fails or the body is not JSON.
   */
  getJson<T>(release: string, path: string): Promise<T> {
    return this.#server.getJson<T>(`releases/${release}/${path}`);
  }

  async #read(): Promise<string> {
    try {
      const pointer = await this.#server.getJson<ReleasePointer>(POINTER);
      this.#current = pointer.release;
    } catch (error) {
      if (!this.#current) {
        this.#check = undefined;
        throw error;
      }
    }

    return this.#current;
  }
}
