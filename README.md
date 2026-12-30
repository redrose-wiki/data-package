# @redrose-wiki/data

Typed, cached client for the Silver Palace game data behind [Red Rose Wiki](https://redrose.wiki).

The types and the client are generated from the dumped configs. Everything is read from the live [Ashley](https://git.nekolab.app/redrose/ashley-dumper) release on `https://assets.redrose.wiki`, except for `fetchEnums()` and `fetchMeta()`, which still read the older dump on [Red Rose Files](https://files.redrose.wiki).

## Installation

The package is published from its GitHub repository:

```sh
pnpm add github:redrose-wiki/data-package
```

The package builds itself on install, so no extra setup is needed.

## Usage

Everything you need to work with the game data is available in the root entry:

```ts
import { assetUrl, localize, stripGameText } from '@redrose-wiki/data';
import type { Character, LocalizedText } from '@redrose-wiki/data';

const name = localize(character.name, 'ja');
const icon = assetUrl(character.icon);
```

Use the `/server` entry for the fetching client, which reads the live release at request time and keeps parsed configs in memory:

```ts
import { data } from '@redrose-wiki/data/server';

const roster = await data.fetchCharacterIndex();
const ashley = await data.fetchCharacter(1501);
```

`data` is a shared `DataClient`. It needs no configuration, and `DATA_RELEASE_URL` and `FILES_SERVER_URL` in the environment replace its two servers. Construct your own for another origin or cache policy:

```ts
import { DataClient } from '@redrose-wiki/data/server';

const client = new DataClient({
  baseUrl: 'http://localhost:5244',
  releaseUrl: 'http://localhost:8765',
  ttlMs: 60_000,
});
```

### Releases

`releaseUrl` is the directory that holds the published releases:

| Path             | Content                                                                          |
| ---------------- | -------------------------------------------------------------------------------- |
| `current.json`   | Id of the live release                                                           |
| `releases/<id>/` | Its documents and `manifest.json`. They never change.                            |
| `images/`, …     | Images, recordings and movies, named by their content and shared by all releases |

The client reads `current.json` again every minute, so a new release or a rollback takes effect without a restart. While it cannot be read, the last known release stays in use. `data.release()` resolves the live id: key anything derived from the data with it. Two calls of one request can see two releases when the pointer moves between them.

To work on unpublished data, let Ashley publish a run into a folder with `publish --run <run> --folder <dir>`, serve that folder and point `DATA_RELEASE_URL` at it.

A release document differs from the older ones:

|                  | Red Rose Files                                                                                                | Release                                                                                                     |
| ---------------- | ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Property names   | `snake_case`                                                                                                  | `camelCase`                                                                                                 |
| Locales          | `en`, `zh`, `zhtw`, `ja`, `ko`                                                                                | Those and `de`, `es`, `fr`, `id`, `pt`, `ru`, `th`                                                          |
| Names            | `LocalizedText`, read with `localize()`                                                                       | The same                                                                                                    |
| Descriptions     | `LocalizedText` with game markup and `{0}` placeholders, read with `parseGameText()` and `substituteValues()` | `LocalizedRichText`: tokens with the values already filled in, read with `localizeRich()` and `plainText()` |
| Values per level | A format string and raw values                                                                                | `LocalizedSeries`, read with `localizeSeries()`                                                             |
| Images           | A path for `assetUrl()`                                                                                       | A `GameImage` with `file`, `width` and `height`, for `data.mediaUrl()`                                      |
| Voice            | `path` and `duration`                                                                                         | A `VoiceTake` with `file`, `duration` and the recording for a male or female player where it differs        |

```ts
import { localize, localizeRich, plainText } from '@redrose-wiki/data';
import { data } from '@redrose-wiki/data/server';

const ashley = await data.fetchCharacter(1501);

const name = localize(ashley.name, 'ru');
const title = plainText(localizeRich(ashley.title, 'ru'));
const portrait = data.mediaUrl(ashley.images.portrait?.file);
```

`mediaUrl()` needs the URL of the release server, which only the server knows. Resolve the URLs in a loader and pass them on. `fetchImageIndex()` finds an image by its path in the game.

Every method takes `{ force: true }` to bypass the cache, and failed requests throw `DataHttpError` carrying `url`, `status` and `notFound`.

## API

| Export                                                   | Entry     | Purpose                                                     |
| -------------------------------------------------------- | --------- | ----------------------------------------------------------- |
| `DataClient`, `data`                                     | `/server` | Typed, cached access to every grouped config, `mediaUrl()`  |
| `ReleaseServer`                                          | `/server` | The live release and its documents                          |
| `FilesServer`, `DataHttpError`                           | `/server` | JSON transport and its error type                           |
| `DataCache`                                              | `/server` | TTL cache with in-flight deduplication                      |
| `assetUrl`, `gameIcon`                                   | root      | Public URLs of dumped assets and inline game glyphs         |
| `localize`, `substituteValues`                           | root      | Localized strings and `{0}`-style placeholders              |
| `localizeRich`, `localizeSeries`, `plainText`            | root      | Resolved text of a release, as tokens and as plain text     |
| `parseGameText`, `stripGameText`, `formatGameValue`      | root      | Game rich text, as nodes, as plain text, and printf formats |
| `RELEASE_SERVER_URL`, `FILES_SERVER_URL`                 | root      | Public URLs of the two servers                              |
| `LOCALES`, `DEFAULT_LOCALE`                              | root      | Constants the data is keyed by                              |
| Every config type (`Character`, `Item`, `WorldMap`, ...) | root      | Type-only, generated from the dump                          |

## Development

```sh
pnpm i
pnpm build
```

| Script           | What it does                                     |
| ---------------- | ------------------------------------------------ |
| `pnpm build`     | Compiles `src/` into `dist/` with declarations   |
| `pnpm typecheck` | `tsc` over the sources and the generator         |
| `pnpm lint`      | ESLint (`pnpm lint:fix` to autofix)              |
| `pnpm format`    | Prettier write (`pnpm format:check` in CI)       |
| `pnpm generate`  | Regenerates the types and the client from a dump |

## Regenerating

`src/types/` (except `shared.ts`) and `src/data.ts` are generated from the dumped configs and must never be edited by hand:

```sh
pnpm generate -- --data <dir> --release <dir>   # or SP_DUMPER_OUTPUT and ASHLEY_RELEASE
pnpm generate -- --remote --release <dir>       # read the file server instead of a local dump
```

`--data` is the sp-dumper output behind Red Rose Files. `--release` is the `data/` directory of an Ashley run, and is always read locally. A target with `scope: 'release'` in the config is read from the release.

Which configs are read, which properties are omitted and which shapes are hand-written is defined in `scripts/generate/config.ts`.

## License

The project is licensed under GNU General Public License v3.0. See [LICENSE](LICENSE) for details.
