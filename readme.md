# OMDb Community SDK

A zero-dependency TypeScript 7 SDK for the [OMDb (Open Movie Database) API](https://www.omdbapi.com/), built on native `fetch` with complete JSDoc annotations, strict type definitions, and Vitest unit tests.

## Features

- **Zero runtime dependencies**: Uses the built-in Web `fetch` and `URLSearchParams` APIs (Node.js 18+, modern browsers, Deno, Bun, edge runtimes).
- **Full OMDb API coverage**:
  - Lookup by IMDb ID (`i`, supports 7- and 8-digit IDs)
  - Lookup by title (`t`)
  - Paginated search (`s` + `page` 1–100)
  - Series seasons (`Season`) and specific episodes (`Season` + `Episode`)
  - `json`, `xml`, and JSONP (`callback`) responses with narrowed TypeScript return types
  - Patron Poster API URL builder & image retrieval helpers (`https://img.omdbapi.com/` — `ArrayBuffer`, metadata, `Blob`, and Base64 Data URL)
- **Structured error handling**: Throws typed `OmdbError` instances for validation, network, HTTP, parsing, and OMDb API errors.
- **Flexible usage**: Configure defaults once in `new Omdb(...)` and override any parameter per call.
- **TypeScript 7 & JSDoc**: Strict typing (`strict`, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`) with full JSDoc comments preserved in emitted `.d.ts` declaration files.

## Requirements

- Node.js `>= 18.0.0` (or any runtime with standard `fetch`)
- An OMDb API key — get a free key at [omdbapi.com/apikey.aspx](https://www.omdbapi.com/apikey.aspx)

## Installation

```bash
npm install @rpratama-codes/omdb-community-sdk
```

## Quick Start

```ts
import { Omdb } from '@rpratama-codes/omdb-community-sdk'

const omdb = new Omdb({
  apiKey: process.env.OMDB_API_KEY!,
})

// 1. Fetch by IMDb ID (recommended)
const movie = await omdb.fetchById({
  imdbId: 'tt1285016',
  plot: 'full',
})
console.log(movie.Title, movie.imdbRating)

// 2. Fetch by title
const byTitle = await omdb.fetchByTitle({
  title: 'Inception',
  year: 2010,
})
console.log(byTitle.Director)

// 3. Search titles with pagination (pages 1–100)
const results = await omdb.fetchSearch({
  search: 'Batman',
  type: 'movie',
  page: 1,
})
console.log(results.totalResults, results.Search)
```

### Constructor Defaults Style

You can also pass default query parameters to the constructor (compatible with earlier versions of this SDK; `OmdbFetch` is also exported as an alias of `Omdb`):

```ts
import { Omdb } from '@rpratama-codes/omdb-community-sdk'

const client = new Omdb({
  apiKey: 'YOUR_API_KEY',
  search: 'Interstellar',
  type: 'movie',
})

const results = await client.fetchSearch()
```

## API Methods

### `fetchById(options?)`

Fetches a movie, series, or episode by IMDb ID (`i`).

```ts
const movie = await omdb.fetchById({
  imdbId: 'tt1285016',
  plot: 'full',
  type: 'movie',
})
```

### `fetchByTitle(options?)`

Fetches the closest matching title (`t`).

```ts
const series = await omdb.fetchByTitle({
  title: 'Game of Thrones',
  type: 'series',
  plot: 'short',
})
```

### `fetchSearch(options?)`

Searches OMDb titles (`s`) and returns up to 10 results per page along with `totalResults`.

```ts
const page2 = await omdb.fetchSearch({
  search: 'Batman',
  type: 'movie',
  year: 2005,
  page: 2,
})
```

### `fetchSeason(options?)`

Fetches all episodes in a series season (`Season`), identified by either `imdbId` or `title`.

```ts
const season1 = await omdb.fetchSeason({
  imdbId: 'tt0944947',
  season: 1,
})
console.log(season1.Episodes)
```

### `fetchEpisode(options?)`

Fetches details for a specific episode (`Season` + `Episode`), identified by either `imdbId` or `title`.

```ts
const pilot = await omdb.fetchEpisode({
  title: 'Game of Thrones',
  season: 1,
  episode: 1,
  plot: 'full',
})
console.log(pilot.Title, pilot.Plot)
```

### Poster API (`img.omdbapi.com`)

Build URLs or retrieve poster images from the OMDb Poster API (`https://img.omdbapi.com/`) as raw bytes (`ArrayBuffer`), structured metadata (`OmdbPosterImage`), a Web `Blob`, or a Base64 Data URL.

> **Note:** Per [omdbapi.com](https://www.omdbapi.com/), the Poster API is only available to OMDb patrons.

```ts
// Build Poster API URL
const posterUrl = omdb.getPosterUrl({ imdbId: 'tt1285016', height: 600 })

// Fetch structured image payload + metadata ({ data, contentType, size, url })
const posterImage = await omdb.fetchPosterImage({ imdbId: 'tt1285016', height: 600 })
console.log(posterImage.contentType, posterImage.size)

// Fetch raw binary bytes (ArrayBuffer)
const posterBytes = await omdb.fetchPoster({ imdbId: 'tt1285016', height: 600 })

// Fetch as a typed Blob
const posterBlob = await omdb.fetchPosterBlob({ imdbId: 'tt1285016', height: 600 })

// Fetch as a Base64 Data URL (e.g. for <img src={dataUrl} />)
const posterDataUrl = await omdb.fetchPosterDataUrl({ imdbId: 'tt1285016', height: 600 })
```

### XML and JSONP Responses

When `format: 'xml'` or `callback` is passed to a fetch method, the SDK resolves to the raw response `string` (automatically inferred by TypeScript):

```ts
const xml: string = await omdb.fetchById({
  imdbId: 'tt1285016',
  format: 'xml',
})

const jsonp: string = await omdb.fetchSearch({
  search: 'Batman',
  callback: 'handleOmdb',
})
```

## Parameter Reference

| SDK Option | OMDb Query Parameter | Applies To | Valid Options / Type | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `apiKey` | `apikey` | All (Required) | `string` | — | Your OMDb API key. |
| `imdbId` | `i` | `fetchById`, `fetchSeason`, `fetchEpisode`, Poster | `string` (e.g. `tt1285016`) | — | Valid 7- or 8-digit IMDb ID. |
| `title` | `t` | `fetchByTitle`, `fetchSeason`, `fetchEpisode` | `string` | — | Movie, series, or episode title. |
| `search` | `s` | `fetchSearch` | `string` | — | Title keyword to search for. |
| `type` | `type` | `fetchById`, `fetchByTitle`, `fetchSearch` | `'movie' \| 'series' \| 'episode'` | — | Filter results by media type. |
| `year` | `y` | `fetchById`, `fetchByTitle`, `fetchSearch` | `number \| string` | — | Year of release. |
| `plot` | `plot` | `fetchById`, `fetchByTitle`, `fetchEpisode` | `'short' \| 'full'` | `'short'` | Return short or full plot. |
| `page` | `page` | `fetchSearch` | Integer `1`–`100` | `1` | Page number of search results. |
| `season` | `Season` | `fetchSeason`, `fetchEpisode`, `fetchById`, `fetchByTitle` | Integer `>= 1` | — | Season number of a series. |
| `episode` | `Episode` | `fetchEpisode`, `fetchById`, `fetchByTitle` | Integer `>= 1` | — | Episode number (requires `season`). |
| `format` | `r` | Data endpoints | `'json' \| 'xml'` | `'json'` | Data format to return. |
| `callback` | `callback` | Data endpoints | `string` | — | JSONP callback function name. |
| `apiVersion` | `v` | Data endpoints | `number \| string` | `1` | API version (reserved for future use). |
| `height` | `h` | Poster methods | Integer `>= 1` | `posterHeight` | Desired poster height in pixels. |
| `posterHeight` | `h` | Constructor | Integer `>= 1` | — | Default poster height in pixels for Poster API calls. |
| `baseUrl` | — | Constructor | URL `string` | `'https://www.omdbapi.com/'` | Override data API endpoint. |
| `posterBaseUrl` | — | Constructor | URL `string` | `'https://img.omdbapi.com/'` | Override Poster API endpoint. |
| `fetch` | — | Constructor | `typeof fetch` | `globalThis.fetch` | Custom `fetch` implementation. |

## Error Handling

All validation, network, HTTP, JSON parsing, and OMDb `{ Response: "False" }` errors throw an `OmdbError` with a structured `code` and optional `statusCode`:

```ts
import { Omdb, OmdbError } from '@rpratama-codes/omdb-community-sdk'

const omdb = new Omdb({ apiKey: 'YOUR_API_KEY' })

try {
  await omdb.fetchByTitle({ title: 'Nonexistent Movie XYZ' })
} catch (error) {
  if (error instanceof OmdbError) {
    console.error(`[${error.code}] (${error.statusCode ?? 'N/A'}): ${error.message}`)
  }
}
```

| `error.code` | Meaning |
| --- | --- |
| `'VALIDATION_ERROR'` | Missing or invalid client config or method parameter (e.g. empty `apiKey`, `page` outside `1`–`100`). |
| `'NETWORK_ERROR'` | Underlying `fetch` call rejected (network/transport failure). |
| `'HTTP_ERROR'` | Non-2xx HTTP response (e.g. `401 Unauthorized` for an invalid API key). |
| `'API_ERROR'` | OMDb returned `{ Response: "False", Error: "..." }` (e.g. `"Movie not found!"`). |
| `'PARSE_ERROR'` | Response body could not be parsed as valid JSON, or Poster API returned a non-image / empty response. |

## Development

```bash
# Compile TypeScript 7 -> dist/ (JS + .d.ts + source maps)
npm run build

# Run strict TypeScript 7 typechecking across src/ and tests/
npm run typecheck

# Run Vitest unit tests once
npm test

# Run Vitest in watch mode
npm run test:watch

# Run Vitest with V8 code coverage
npm run test:coverage
```

## License

SDK code is licensed under the [MIT License](./LICENSE.md).  
OMDb API content is provided by [OMDb API](https://www.omdbapi.com/) and licensed under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/).
