/**
 * Thrown when a data server rejects a request or answers with something
 * other than JSON.
 */
export class DataHttpError extends Error {
  override readonly name = 'DataHttpError';

  /** Requested URL. */
  readonly url: string;

  /** HTTP status code, or `0` when the request never completed. */
  readonly status: number;

  constructor(message: string, url: string, status: number, options?: ErrorOptions) {
    super(message, options);

    this.url = url;
    this.status = status;
  }

  /** Whether the file server has no such config. */
  get notFound(): boolean {
    return this.status === 404;
  }
}

/**
 * Minimal JSON client for Red Rose Files or for an Ashley release.
 */
export class FilesServer {
  /** Origin of the file server, without a trailing slash. */
  readonly baseUrl: string;

  readonly #root: string;

  /**
   * @param baseUrl Origin of the server.
   * @param root Path the files are served under. Red Rose Files serves them
   * under `/d`. An Ashley release is served from its own root, so pass `''`.
   */
  constructor(baseUrl: string, root = '/d') {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.#root = root;
  }

  /**
   * Build the public URL of a file on the server.
   *
   * @param path Path under the served root, without a leading slash.
   */
  url(path: string): string {
    return `${this.baseUrl}${this.#root}/${path}`;
  }

  /**
   * Download and parse one JSON file.
   *
   * @param path Path under the served root, without a leading slash.
   * @throws {DataHttpError} When the request fails or the body is not JSON.
   */
  async getJson<T>(path: string): Promise<T> {
    const url = this.url(path);

    let response: Response;
    try {
      response = await fetch(url, {
        cache: 'no-cache',
        headers: { 'Cache-Control': 'no-cache' },
      });
    } catch (error) {
      throw new DataHttpError(`GET ${url} failed.`, url, 0, { cause: error });
    }

    if (!response.ok) {
      throw new DataHttpError(
        `GET ${url} failed: ${response.status} ${response.statusText}`,
        url,
        response.status,
      );
    }

    try {
      return (await response.json()) as T;
    } catch (error) {
      throw new DataHttpError(`GET ${url} returned invalid JSON.`, url, response.status, {
        cause: error,
      });
    }
  }
}
