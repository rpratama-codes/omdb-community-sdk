/**
 * Type definitions for the OMDb (Open Movie Database) API SDK.
 *
 * @see https://www.omdbapi.com/
 * @module types
 */

/**
 * Valid media types supported by the OMDb `type` query parameter.
 *
 * @see https://www.omdbapi.com/#parameters
 */
export type OmdbMediaType = 'movie' | 'series' | 'episode'

/**
 * Plot length option supported by the OMDb `plot` query parameter.
 *
 * @defaultValue `'short'`
 * @see https://www.omdbapi.com/#parameters
 */
export type OmdbPlotType = 'short' | 'full'

/**
 * Response format supported by the OMDb `r` query parameter.
 *
 * @defaultValue `'json'`
 * @see https://www.omdbapi.com/#parameters
 */
export type OmdbResponseFormat = 'json' | 'xml'

/**
 * Custom `fetch` implementation compatible with the standard Fetch API.
 */
export type FetchImplementation = typeof globalThis.fetch

/**
 * Shared query options supported across OMDb data endpoints.
 */
export interface OmdbCommonOptions {
  /**
   * Type of result to return (`type` query parameter).
   */
  type?: OmdbMediaType | undefined

  /**
   * Year of release (`y` query parameter).
   */
  year?: number | string | undefined

  /**
   * Data format to return (`r` query parameter).
   *
   * When set to `'xml'`, SDK fetch methods resolve to the raw XML string.
   *
   * @defaultValue `'json'`
   */
  format?: OmdbResponseFormat | undefined

  /**
   * JSONP callback name (`callback` query parameter).
   *
   * When set, SDK fetch methods resolve to the raw JSONP text response.
   */
  callback?: string | undefined

  /**
   * OMDb API version (`v` query parameter, reserved for future use).
   *
   * @defaultValue `1`
   */
  apiVersion?: number | string | undefined
}

/**
 * Configuration options for initializing an {@link Omdb} client instance.
 *
 * Any query parameter provided here acts as a default for subsequent requests
 * and can be overridden on individual method calls.
 *
 * @example
 * ```ts
 * const omdb = new Omdb({
 *   apiKey: 'YOUR_API_KEY',
 *   plot: 'full',
 * })
 * ```
 */
export interface OmdbConfig extends OmdbCommonOptions {
  /**
   * Your OMDb API key (`apikey` query parameter).
   *
   * @see https://www.omdbapi.com/apikey.aspx
   */
  apiKey: string

  /**
   * Default IMDb ID (`i` query parameter, e.g. `'tt1285016'`).
   * Supports 7-digit and 8-digit IMDb IDs.
   */
  imdbId?: string | undefined

  /**
   * Default movie, series, or episode title (`t` query parameter).
   */
  title?: string | undefined

  /**
   * Default search keyword (`s` query parameter).
   */
  search?: string | undefined

  /**
   * Default plot length (`plot` query parameter).
   *
   * @defaultValue `'short'`
   */
  plot?: OmdbPlotType | undefined

  /**
   * Default search results page number (`page` query parameter, `1`–`100`).
   *
   * @defaultValue `1`
   */
  page?: number | undefined

  /**
   * Default season number (`Season` query parameter).
   */
  season?: number | undefined

  /**
   * Default episode number (`Episode` query parameter).
   */
  episode?: number | undefined

  /**
   * Optional override for the OMDb data API base URL.
   *
   * @defaultValue `'https://www.omdbapi.com/'`
   */
  baseUrl?: string | undefined

  /**
   * Optional override for the OMDb Poster API base URL.
   *
   * @defaultValue `'https://img.omdbapi.com/'`
   */
  posterBaseUrl?: string | undefined

  /**
   * Default desired poster height in pixels (`h` query parameter) for Poster API requests.
   * Must be a positive integer (`>= 1`).
   */
  posterHeight?: number | undefined

  /**
   * Optional custom `fetch` implementation for dependency injection,
   * custom middleware, or unit testing.
   *
   * @defaultValue `globalThis.fetch`
   */
  fetch?: FetchImplementation | undefined
}

/**
 * Options for fetching a single movie, series, or episode by IMDb ID (`i`).
 */
export interface FetchByIdOptions extends OmdbCommonOptions {
  /**
   * A valid IMDb ID (e.g. `'tt1285016'`). Falls back to the instance default if omitted.
   */
  imdbId?: string | undefined

  /**
   * Return a short or full plot (`plot` query parameter).
   *
   * @defaultValue `'short'`
   */
  plot?: OmdbPlotType | undefined

  /**
   * Optional season number (`Season` query parameter).
   */
  season?: number | undefined

  /**
   * Optional episode number (`Episode` query parameter). Requires `season`.
   */
  episode?: number | undefined
}

/**
 * Options for fetching a single movie, series, or episode by title (`t`).
 */
export interface FetchByTitleOptions extends OmdbCommonOptions {
  /**
   * Movie, series, or episode title to look up. Falls back to the instance default if omitted.
   */
  title?: string | undefined

  /**
   * Return a short or full plot (`plot` query parameter).
   *
   * @defaultValue `'short'`
   */
  plot?: OmdbPlotType | undefined

  /**
   * Optional season number (`Season` query parameter).
   */
  season?: number | undefined

  /**
   * Optional episode number (`Episode` query parameter). Requires `season`.
   */
  episode?: number | undefined
}

/**
 * Options for searching OMDb titles (`s`).
 */
export interface FetchSearchOptions extends OmdbCommonOptions {
  /**
   * Movie or series title keyword to search for (`s` query parameter).
   * Falls back to the instance default if omitted.
   */
  search?: string | undefined

  /**
   * Page number of search results to return (`page` query parameter, `1`–`100`).
   *
   * @defaultValue `1`
   */
  page?: number | undefined
}

/**
 * Options for fetching all episodes in a series season (`Season` parameter).
 */
export interface FetchSeasonOptions {
  /**
   * IMDb ID of the series (`i` query parameter). Provide either `imdbId` or `title`.
   */
  imdbId?: string | undefined

  /**
   * Title of the series (`t` query parameter). Provide either `imdbId` or `title`.
   */
  title?: string | undefined

  /**
   * Season number to fetch (positive integer, `Season` query parameter).
   */
  season?: number | undefined

  /**
   * Data format to return (`r` query parameter).
   *
   * @defaultValue `'json'`
   */
  format?: OmdbResponseFormat | undefined

  /**
   * JSONP callback name (`callback` query parameter).
   */
  callback?: string | undefined

  /**
   * OMDb API version (`v` query parameter).
   */
  apiVersion?: number | string | undefined
}

/**
 * Options for fetching a single episode of a series (`Season` and `Episode` parameters).
 */
export interface FetchEpisodeOptions extends FetchSeasonOptions {
  /**
   * Episode number to fetch (positive integer, `Episode` query parameter).
   */
  episode?: number | undefined

  /**
   * Return a short or full plot (`plot` query parameter).
   *
   * @defaultValue `'short'`
   */
  plot?: OmdbPlotType | undefined
}

/**
 * Options for building or fetching an OMDb Poster API image URL.
 *
 * @remarks
 * The Poster API (`https://img.omdbapi.com/`) is only available to OMDb patrons.
 *
 * @see https://www.omdbapi.com/#usage
 */
export interface PosterOptions {
  /**
   * A valid IMDb ID (`i` query parameter, e.g. `'tt1285016'`).
   * Falls back to the instance default if omitted.
   */
  imdbId?: string | undefined

  /**
   * Optional desired poster height in pixels (`h` query parameter).
   * Falls back to the instance `posterHeight` default if omitted.
   */
  height?: number | undefined
}

/**
 * Poster image binary payload and metadata returned by {@link Omdb.fetchPosterImage}.
 *
 * @see https://www.omdbapi.com/#usage
 */
export interface OmdbPosterImage {
  /** Raw binary poster image data. */
  data: ArrayBuffer
  /** Resolved MIME content type of the image (e.g. `'image/jpeg'`, `'image/png'`). */
  contentType: string
  /** Byte length of the retrieved poster image. */
  size: number
  /** Resolved Poster API URL that served the image. */
  url: string
}

/**
 * Helper option shape representing requests that return raw text
 * (XML responses or JSONP callback responses).
 */
export type RawTextResponseOptions =
  | { format: 'xml' }
  | { callback: string }

/**
 * A single third-party rating entry returned in an OMDb title detail response.
 */
export interface OmdbRating {
  /** Name of the rating source (e.g. `'Internet Movie Database'`, `'Rotten Tomatoes'`, `'Metacritic'`). */
  Source: string
  /** Formatted score string (e.g. `'7.8/10'`, `'96%'`, `'95/100'`). */
  Value: string
}

/**
 * Detailed OMDb response for a movie, series, or episode lookup (`i` or `t`).
 */
export interface OmdbDetailResponse {
  /** Title of the work. */
  Title: string
  /** Release year or year range (e.g. `'2010'` or `'2011–2019'`). */
  Year: string
  /** Content rating (e.g. `'PG-13'`, `'TV-MA'`, `'N/A'`). */
  Rated: string
  /** Original release date string. */
  Released: string
  /** Runtime string (e.g. `'120 min'`). */
  Runtime: string
  /** Comma-separated list of genres. */
  Genre: string
  /** Director name(s). */
  Director: string
  /** Writer name(s). */
  Writer: string
  /** Comma-separated list of main actors. */
  Actors: string
  /** Short or full plot synopsis. */
  Plot: string
  /** Comma-separated list of languages. */
  Language: string
  /** Comma-separated list of countries. */
  Country: string
  /** Awards summary text. */
  Awards: string
  /** URL to the poster image, or `'N/A'`. */
  Poster: string
  /** Array of ratings from external sources. */
  Ratings: OmdbRating[]
  /** Metascore string or `'N/A'`. */
  Metascore: string
  /** IMDb rating string (e.g. `'7.8'`) or `'N/A'`. */
  imdbRating: string
  /** Formatted IMDb vote count (e.g. `'750,000'`) or `'N/A'`. */
  imdbVotes: string
  /** Unique IMDb identifier (e.g. `'tt1285016'`). */
  imdbID: string
  /** Media type (`'movie'`, `'series'`, `'episode'`, or another string if expanded by OMDb). */
  Type: OmdbMediaType | (string & {})
  /** DVD release date (typically present on movie responses). */
  DVD?: string
  /** Box office gross string (typically present on movie responses). */
  BoxOffice?: string
  /** Production studio (typically present on movie responses). */
  Production?: string
  /** Official website URL or `'N/A'` (typically present on movie responses). */
  Website?: string
  /** Total number of seasons as a numeric string (present on series responses). */
  totalSeasons?: string
  /** Season number as a numeric string (present on episode responses). */
  Season?: string
  /** Episode number as a numeric string (present on episode responses). */
  Episode?: string
  /** Parent series IMDb ID (present on episode responses). */
  seriesID?: string
  /** Indicates a successful OMDb API response. */
  Response: 'True'
}

/**
 * Detailed OMDb response for a single episode lookup (`Season` + `Episode`).
 */
export interface OmdbEpisodeResponse extends OmdbDetailResponse {
  /** Season number as a numeric string. */
  Season: string
  /** Episode number as a numeric string. */
  Episode: string
  /** Parent series IMDb ID. */
  seriesID: string
  /** Media type is `'episode'`. */
  Type: 'episode'
}

/**
 * Summary entry for an episode within an {@link OmdbSeasonResponse}.
 */
export interface OmdbSeasonEpisodeSummary {
  /** Episode title. */
  Title: string
  /** Episode release date (`YYYY-MM-DD` or `'N/A'`). */
  Released: string
  /** Episode number as a numeric string. */
  Episode: string
  /** IMDb rating string or `'N/A'`. */
  imdbRating: string
  /** Episode IMDb ID. */
  imdbID: string
}

/**
 * OMDb response returned when querying all episodes of a season (`Season` without `Episode`).
 */
export interface OmdbSeasonResponse {
  /** Series title. */
  Title: string
  /** Season number as a numeric string. */
  Season: string
  /** Total seasons available for the series as a numeric string. */
  totalSeasons: string
  /** List of episodes in the requested season. */
  Episodes: OmdbSeasonEpisodeSummary[]
  /** Indicates a successful OMDb API response. */
  Response: 'True'
}

/**
 * Summary entry for a single title in an {@link OmdbSearchResponse}.
 */
export interface OmdbSearchItem {
  /** Title of the work. */
  Title: string
  /** Release year or year range. */
  Year: string
  /** Unique IMDb identifier. */
  imdbID: string
  /** Media type (`'movie'`, `'series'`, `'episode'`, etc.). */
  Type: OmdbMediaType | (string & {})
  /** Poster image URL or `'N/A'`. */
  Poster: string
}

/**
 * Paginated OMDb search response returned by the `s` query parameter.
 */
export interface OmdbSearchResponse {
  /** Array of matching search result summaries (up to 10 per page). */
  Search: OmdbSearchItem[]
  /** Total number of matching titles across all pages, returned as a numeric string. */
  totalResults: string
  /** Indicates a successful OMDb API response. */
  Response: 'True'
}

/**
 * Error payload returned by the OMDb API when `Response` is `'False'`.
 */
export interface OmdbApiErrorResponse {
  /** Indicates the OMDb API rejected or could not satisfy the request. */
  Response: 'False'
  /** Human-readable error message from OMDb (e.g. `'Movie not found!'`, `'Invalid API key!'`). */
  Error: string
}
