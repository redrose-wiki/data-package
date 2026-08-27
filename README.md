# @redrose-wiki/data

Typed, cached client for the Silver Palace game data behind [Red Rose Wiki](https://redrose.wiki).

The types and the client are generated from the dumped configs, served on [Red Rose Files](https://files.redrose.wiki).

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

Use the `/server` entry for the fetching client, which reads Red Rose Files at request time and keeps parsed configs in memory:

```ts
import { data } from '@redrose-wiki/data/server';

const roster = await data.fetchCharacterIndex();
const ashley = await data.fetchCharacter(1501);
```

`data` is a shared `DataClient` reading `FILES_SERVER_URL` from the environment, falling back to the public origin. Construct your own for a different origin or cache policy:

```ts
import { DataClient } from '@redrose-wiki/data/server';

const client = new DataClient({ baseUrl: 'http://localhost:5244', ttlMs: 60_000 });
```

Every method takes `{ force: true }` to bypass the cache, and failed requests throw `DataHttpError` carrying `url`, `status` and `notFound`.

## API

| Export                                                   | Entry     | Purpose                                                     |
| -------------------------------------------------------- | --------- | ----------------------------------------------------------- |
| `DataClient`, `data`                                     | `/server` | Typed, cached access to every grouped config                |
| `FilesServer`, `DataHttpError`                           | `/server` | JSON transport and its error type                           |
| `DataCache`                                              | `/server` | TTL cache with in-flight deduplication                      |
| `assetUrl`, `gameIcon`                                   | root      | Public URLs of dumped assets and inline game glyphs         |
| `localize`, `substituteValues`                           | root      | Localized strings and `{0}`-style placeholders              |
| `parseGameText`, `stripGameText`, `formatGameValue`      | root      | Game rich text, as nodes, as plain text, and printf formats |
| `FILES_SERVER_URL`, `LOCALES`, `DEFAULT_LOCALE`          | root      | Constants the data is keyed by                              |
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
pnpm generate -- --data <dir>      # or SP_DUMPER_OUTPUT=<dir>
pnpm generate -- --remote          # read the file server instead of a local dump
```

Which configs are read, which properties are omitted and which shapes are hand-written is defined in `scripts/generate/config.ts`.

## License

The project is licensed under GNU General Public License v3.0. See [LICENSE](LICENSE) for details.
