/**
 * Thrown when Red Rose Files rejects a request or answers with something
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
 * Minimal JSON client for the Red Rose Files server.
 */
export class FilesServer {
  /** Origin of the file server, without a trailing slash. */
  readonly baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  /**
   * Build the public URL of a file on the server.
   *
   * @param path Path under the served root, without a leading slash.
   */
  url(path: string): string {
    return `${this.baseUrl}/d/${path}`;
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
