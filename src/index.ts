/**
 * OMDb (Open Movie Database) API TypeScript SDK.
 *
 * @see https://www.omdbapi.com/
 * @packageDocumentation
 */

export { Omdb, OmdbFetch, OMDB_BASE_URL, OMDB_POSTER_BASE_URL } from './client.js'
export { OmdbError } from './errors.js'
export type { OmdbErrorCode, OmdbErrorOptions } from './errors.js'
export type {
  FetchByIdOptions,
  FetchByTitleOptions,
  FetchEpisodeOptions,
  FetchImplementation,
  FetchSearchOptions,
  FetchSeasonOptions,
  OmdbApiErrorResponse,
  OmdbCommonOptions,
  OmdbConfig,
  OmdbDetailResponse,
  OmdbEpisodeResponse,
  OmdbMediaType,
  OmdbPlotType,
  OmdbPosterImage,
  OmdbRating,
  OmdbResponseFormat,
  OmdbSearchItem,
  OmdbSearchResponse,
  OmdbSeasonEpisodeSummary,
  OmdbSeasonResponse,
  PosterOptions,
  RawTextResponseOptions,
} from './types.js'
