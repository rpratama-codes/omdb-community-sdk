/**
 * Core OMDb API client implementation.
 *
 * @see https://www.omdbapi.com/
 * @module client
 */

import { OmdbError } from './errors.js'
import type {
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
  OmdbResponseFormat,
  OmdbSearchResponse,
  OmdbSeasonResponse,
  PosterOptions,
  RawTextResponseOptions,
} from './types.js'

/**
 * Default base URL for OMDb data API requests.
 *
 * @see https://www.omdbapi.com/#usage
 */
export const OMDB_BASE_URL = 'https://www.omdbapi.com/'

/**
 * Default base URL for OMDb Poster API requests (patron-only).
 *
 * @see https://www.omdbapi.com/#usage
 */
export const OMDB_POSTER_BASE_URL = 'https://img.omdbapi.com/'

const VALID_MEDIA_TYPES: ReadonlySet<string> = new Set<OmdbMediaType>([
  'movie',
  'series',
  'episode',
])

const VALID_PLOT_TYPES: ReadonlySet<string> = new Set<OmdbPlotType>([
  'short',
  'full',
])

const VALID_FORMATS: ReadonlySet<string> = new Set<OmdbResponseFormat>([
  'json',
  'xml',
])

/**
 * Type guard that checks whether a parsed JSON payload is an OMDb error response.
 *
 * @param payload - Parsed JSON value returned by OMDb.
 * @returns `true` if the payload has `Response: 'False'`.
 */
function isOmdbApiError(payload: unknown): payload is OmdbApiErrorResponse {
  return (
    typeof payload === 'object' &&
    payload !== null &&
    'Response' in payload &&
    (payload as { Response: unknown }).Response === 'False'
  )
}

/**
 * Validates that a required string parameter is present and non-empty after trimming.
 *
 * @param value - Candidate value to validate.
 * @param fieldName - Parameter name included in validation error messages.
 * @returns Trimmed non-empty string.
 * @throws {OmdbError} With code `'VALIDATION_ERROR'` if the value is missing or blank.
 */
function requireNonEmptyString(value: unknown, fieldName: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new OmdbError(`${fieldName} must be a non-empty string`, {
      code: 'VALIDATION_ERROR',
    })
  }
  return value.trim()
}

/**
 * Validates that a numeric parameter is a positive integer within optional bounds.
 *
 * @param value - Candidate number to validate.
 * @param fieldName - Parameter name included in validation error messages.
 * @param min - Minimum inclusive value (defaults to `1`).
 * @param max - Optional maximum inclusive value.
 * @returns Validated integer.
 * @throws {OmdbError} With code `'VALIDATION_ERROR'` if invalid.
 */
function validatePositiveInteger(
  value: number,
  fieldName: string,
  min = 1,
  max?: number,
): number {
  if (!Number.isInteger(value) || value < min || (max !== undefined && value > max)) {
    const rangeDesc = max !== undefined ? `between ${min} and ${max}` : `>= ${min}`
    throw new OmdbError(`${fieldName} must be an integer ${rangeDesc}`, {
      code: 'VALIDATION_ERROR',
    })
  }
  return value
}

/**
 * Validates a URL string and returns its normalized `URL` instance.
 *
 * @param url - Candidate URL string.
 * @param fieldName - Configuration field name for error reporting.
 * @returns Parsed `URL` object.
 * @throws {OmdbError} With code `'VALIDATION_ERROR'` if the URL is malformed.
 */
function validateUrl(url: string, fieldName: string): string {
  try {
    return new URL(url).toString()
  } catch (error) {
    throw new OmdbError(`${fieldName} must be a valid URL`, {
      code: 'VALIDATION_ERROR',
      cause: error,
    })
  }
}

/**
 * Detects common image MIME types from binary magic bytes when the server
 * omits or sends a generic `Content-Type` header.
 *
 * @param buffer - Raw binary image data.
 * @returns Detected MIME type (e.g. `'image/jpeg'`, `'image/png'`) or `undefined`.
 */
function detectImageContentType(buffer: ArrayBuffer): string | undefined {
  const bytes = new Uint8Array(buffer)
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return 'image/png'
  }
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return 'image/jpeg'
  }
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38
  ) {
    return 'image/gif'
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp'
  }
  return undefined
}

/**
 * Encodes an `ArrayBuffer` into a Base64 string using standard Web APIs.
 * Processes bytes in chunks to avoid call stack limits on large poster images.
 *
 * @param buffer - Binary payload to encode.
 * @returns Base64-encoded string.
 */
function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  const chunkSize = 0x8000
  const chunks: string[] = []
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    chunks.push(String.fromCharCode(...bytes.subarray(offset, offset + chunkSize)))
  }
  return globalThis.btoa(chunks.join(''))
}

/**
 * SDK client for interacting with the OMDb (Open Movie Database) REST API.
 *
 * Supports fetching titles by IMDb ID (`i`), by exact/closest title (`t`),
 * paginated search (`s`), series seasons (`Season`), specific episodes
 * (`Season` + `Episode`), and Poster API URLs/images (`img.omdbapi.com`).
 *
 * Parameters configured in the constructor act as instance defaults and can be
 * overridden on any method call.
 *
 * @see https://www.omdbapi.com/
 *
 * @example
 * ```ts
 * import { Omdb } from '@rpratama-codes/omdb-community-sdk'
 *
 * const omdb = new Omdb({ apiKey: 'YOUR_API_KEY' })
 *
 * const movie = await omdb.fetchById({ imdbId: 'tt1285016', plot: 'full' })
 * const results = await omdb.fetchSearch({ search: 'Batman', page: 1 })
 * ```
 */
export class Omdb {
  private readonly apiKey: string
  private readonly baseUrl: string
  private readonly posterBaseUrl: string
  private readonly fetchImpl: FetchImplementation
  private readonly defaults: Omit<
    OmdbConfig,
    'apiKey' | 'baseUrl' | 'posterBaseUrl' | 'fetch'
  >

  /**
   * Creates a new {@link Omdb} API client instance.
   *
   * @param config - Client configuration including the required `apiKey` and optional default query parameters.
   * @throws {OmdbError} With code `'VALIDATION_ERROR'` if `apiKey` is empty or `baseUrl`/`posterBaseUrl` is invalid.
   */
  public constructor(config: OmdbConfig) {
    if (typeof config !== 'object' || config === null) {
      throw new OmdbError('config must be an object', {
        code: 'VALIDATION_ERROR',
      })
    }

    this.apiKey = requireNonEmptyString(config.apiKey, 'apiKey')
    this.baseUrl = validateUrl(config.baseUrl ?? OMDB_BASE_URL, 'baseUrl')
    this.posterBaseUrl = validateUrl(
      config.posterBaseUrl ?? OMDB_POSTER_BASE_URL,
      'posterBaseUrl',
    )
    if (config.posterHeight !== undefined) {
      validatePositiveInteger(config.posterHeight, 'posterHeight')
    }
    this.fetchImpl = config.fetch ?? ((...args) => globalThis.fetch(...args))

    this.defaults = {
      imdbId: config.imdbId,
      title: config.title,
      search: config.search,
      type: config.type,
      year: config.year,
      plot: config.plot,
      page: config.page,
      season: config.season,
      episode: config.episode,
      format: config.format,
      callback: config.callback,
      apiVersion: config.apiVersion,
      posterHeight: config.posterHeight,
    }
  }

  /**
   * Fetches a movie, series, or episode by its IMDb ID (`i` parameter).
   *
   * @param options - Request options overriding constructor defaults (returns raw string when `format: 'xml'` or `callback` is provided).
   * @returns Parsed {@link OmdbDetailResponse} JSON object, or raw `string` for XML/JSONP responses.
   * @throws {OmdbError} On validation, network, HTTP, JSON parsing, or OMDb API errors.
   *
   * @remarks
   * If `format: 'xml'` or `callback` is configured on the constructor rather than passed
   * to this method, the runtime return value is a raw `string`. Pass those options directly
   * to the method call for narrowed `Promise<string>` type inference.
   *
   * @example
   * ```ts
   * const movie = await omdb.fetchById({ imdbId: 'tt1285016', plot: 'full' })
   * ```
   */
  public fetchById(
    options: FetchByIdOptions & RawTextResponseOptions,
  ): Promise<string>
  public fetchById(
    options?: Omit<FetchByIdOptions, 'format' | 'callback'> & {
      format?: 'json' | undefined
      callback?: undefined
    },
  ): Promise<OmdbDetailResponse>
  public fetchById(
    options?: FetchByIdOptions,
  ): Promise<OmdbDetailResponse | string>
  public async fetchById(
    options: FetchByIdOptions = {},
  ): Promise<OmdbDetailResponse | string> {
    const imdbId = requireNonEmptyString(
      options.imdbId ?? this.defaults.imdbId,
      'imdbId',
    )

    const params = this.createBaseParams(options)
    params.set('i', imdbId)
    this.appendPlotParam(params, options.plot ?? this.defaults.plot)
    this.appendSeasonEpisodeParams(
      params,
      options.season ?? this.defaults.season,
      options.episode ?? this.defaults.episode,
    )

    return this.request<OmdbDetailResponse>(params, options)
  }

  /**
   * Fetches a movie, series, or episode by title (`t` parameter).
   *
   * @param options - Request options overriding constructor defaults (returns raw string when `format: 'xml'` or `callback` is provided).
   * @returns Parsed {@link OmdbDetailResponse} JSON object, or raw `string` for XML/JSONP responses.
   * @throws {OmdbError} On validation, network, HTTP, JSON parsing, or OMDb API errors.
   *
   * @example
   * ```ts
   * const movie = await omdb.fetchByTitle({ title: 'Inception', year: 2010 })
   * ```
   */
  public fetchByTitle(
    options: FetchByTitleOptions & RawTextResponseOptions,
  ): Promise<string>
  public fetchByTitle(
    options?: Omit<FetchByTitleOptions, 'format' | 'callback'> & {
      format?: 'json' | undefined
      callback?: undefined
    },
  ): Promise<OmdbDetailResponse>
  public fetchByTitle(
    options?: FetchByTitleOptions,
  ): Promise<OmdbDetailResponse | string>
  public async fetchByTitle(
    options: FetchByTitleOptions = {},
  ): Promise<OmdbDetailResponse | string> {
    const title = requireNonEmptyString(
      options.title ?? this.defaults.title,
      'title',
    )

    const params = this.createBaseParams(options)
    params.set('t', title)
    this.appendPlotParam(params, options.plot ?? this.defaults.plot)
    this.appendSeasonEpisodeParams(
      params,
      options.season ?? this.defaults.season,
      options.episode ?? this.defaults.episode,
    )

    return this.request<OmdbDetailResponse>(params, options)
  }

  /**
   * Searches OMDb titles using a keyword query (`s` parameter) with optional pagination.
   *
   * @param options - Search options overriding constructor defaults (returns raw string when `format: 'xml'` or `callback` is provided).
   * @returns Parsed {@link OmdbSearchResponse} containing `Search` items and `totalResults`, or raw `string` for XML/JSONP responses.
   * @throws {OmdbError} On validation (e.g. missing `search` or `page` outside `1`–`100`), network, HTTP, parsing, or API errors.
   *
   * @example
   * ```ts
   * const results = await omdb.fetchSearch({
   *   search: 'Batman',
   *   type: 'movie',
   *   page: 2,
   * })
   * ```
   */
  public fetchSearch(
    options: FetchSearchOptions & RawTextResponseOptions,
  ): Promise<string>
  public fetchSearch(
    options?: Omit<FetchSearchOptions, 'format' | 'callback'> & {
      format?: 'json' | undefined
      callback?: undefined
    },
  ): Promise<OmdbSearchResponse>
  public fetchSearch(
    options?: FetchSearchOptions,
  ): Promise<OmdbSearchResponse | string>
  public async fetchSearch(
    options: FetchSearchOptions = {},
  ): Promise<OmdbSearchResponse | string> {
    const search = requireNonEmptyString(
      options.search ?? this.defaults.search,
      'search',
    )

    const params = this.createBaseParams(options)
    params.set('s', search)

    const page = options.page ?? this.defaults.page
    if (page !== undefined) {
      params.set('page', String(validatePositiveInteger(page, 'page', 1, 100)))
    }

    return this.request<OmdbSearchResponse>(params, options)
  }

  /**
   * Fetches all episodes for a specific season of a series (`Season` parameter).
   *
   * Requires either `imdbId` or `title` (from `options` or constructor defaults) and a positive `season` number.
   * If both `imdbId` and `title` are available, `imdbId` takes precedence unless only `title` was passed in `options`.
   *
   * @param options - Season lookup options.
   * @returns Parsed {@link OmdbSeasonResponse}, or raw `string` for XML/JSONP responses.
   * @throws {OmdbError} On validation, network, HTTP, parsing, or API errors.
   *
   * @example
   * ```ts
   * const season1 = await omdb.fetchSeason({
   *   imdbId: 'tt0944947',
   *   season: 1,
   * })
   * ```
   */
  public fetchSeason(
    options: FetchSeasonOptions & RawTextResponseOptions,
  ): Promise<string>
  public fetchSeason(
    options?: Omit<FetchSeasonOptions, 'format' | 'callback'> & {
      format?: 'json' | undefined
      callback?: undefined
    },
  ): Promise<OmdbSeasonResponse>
  public fetchSeason(
    options?: FetchSeasonOptions,
  ): Promise<OmdbSeasonResponse | string>
  public async fetchSeason(
    options: FetchSeasonOptions = {},
  ): Promise<OmdbSeasonResponse | string> {
    const season = options.season ?? this.defaults.season
    if (season === undefined) {
      throw new OmdbError('season is required and must be an integer >= 1', {
        code: 'VALIDATION_ERROR',
      })
    }

    const params = this.createBaseParams({
      format: options.format,
      callback: options.callback,
      apiVersion: options.apiVersion,
    })

    this.appendSeriesIdentifier(params, options.imdbId, options.title)
    params.set('Season', String(validatePositiveInteger(season, 'season')))

    return this.request<OmdbSeasonResponse>(params, options)
  }

  /**
   * Fetches details for a specific episode of a series (`Season` and `Episode` parameters).
   *
   * Requires either `imdbId` or `title` (from `options` or constructor defaults),
   * along with positive integers for both `season` and `episode`.
   *
   * @param options - Episode lookup options.
   * @returns Parsed {@link OmdbEpisodeResponse}, or raw `string` for XML/JSONP responses.
   * @throws {OmdbError} On validation, network, HTTP, parsing, or API errors.
   *
   * @example
   * ```ts
   * const pilot = await omdb.fetchEpisode({
   *   title: 'Game of Thrones',
   *   season: 1,
   *   episode: 1,
   *   plot: 'full',
   * })
   * ```
   */
  public fetchEpisode(
    options: FetchEpisodeOptions & RawTextResponseOptions,
  ): Promise<string>
  public fetchEpisode(
    options?: Omit<FetchEpisodeOptions, 'format' | 'callback'> & {
      format?: 'json' | undefined
      callback?: undefined
    },
  ): Promise<OmdbEpisodeResponse>
  public fetchEpisode(
    options?: FetchEpisodeOptions,
  ): Promise<OmdbEpisodeResponse | string>
  public async fetchEpisode(
    options: FetchEpisodeOptions = {},
  ): Promise<OmdbEpisodeResponse | string> {
    const season = options.season ?? this.defaults.season
    if (season === undefined) {
      throw new OmdbError('season is required and must be an integer >= 1', {
        code: 'VALIDATION_ERROR',
      })
    }

    const episode = options.episode ?? this.defaults.episode
    if (episode === undefined) {
      throw new OmdbError('episode is required and must be an integer >= 1', {
        code: 'VALIDATION_ERROR',
      })
    }

    const params = this.createBaseParams({
      format: options.format,
      callback: options.callback,
      apiVersion: options.apiVersion,
    })

    this.appendSeriesIdentifier(params, options.imdbId, options.title)
    params.set('Season', String(validatePositiveInteger(season, 'season')))
    params.set('Episode', String(validatePositiveInteger(episode, 'episode')))
    this.appendPlotParam(params, options.plot ?? this.defaults.plot)

    return this.request<OmdbEpisodeResponse>(params, options)
  }

  /**
   * Builds a Poster API URL (`https://img.omdbapi.com/?apikey=...&i=...`) for the given IMDb ID.
   *
   * @remarks
   * The OMDb Poster API is only available to OMDb patrons.
   *
   * @param options - Poster options including `imdbId` and optional `height`.
   * @returns Fully qualified Poster API URL string.
   * @throws {OmdbError} With code `'VALIDATION_ERROR'` if `imdbId` is missing or `height` is not a positive integer.
   *
   * @example
   * ```ts
   * const posterUrl = omdb.getPosterUrl({ imdbId: 'tt1285016', height: 600 })
   * ```
   */
  public getPosterUrl(options: PosterOptions = {}): string {
    const imdbId = requireNonEmptyString(
      options.imdbId ?? this.defaults.imdbId,
      'imdbId',
    )

    const url = new URL(this.posterBaseUrl)
    url.searchParams.set('apikey', this.apiKey)
    url.searchParams.set('i', imdbId)

    const height = options.height ?? this.defaults.posterHeight
    if (height !== undefined) {
      url.searchParams.set(
        'h',
        String(validatePositiveInteger(height, 'height')),
      )
    }

    return url.toString()
  }

  /**
   * Fetches a poster image and its metadata from the OMDb Poster API (`img.omdbapi.com`).
   *
   * Validates that the server returns a non-empty image response and resolves the
   * MIME `contentType` from the response headers or binary magic bytes.
   *
   * @remarks
   * The OMDb Poster API is only available to OMDb patrons.
   *
   * @param options - Poster options including `imdbId` and optional `height`.
   * @returns Structured {@link OmdbPosterImage} containing raw bytes, `contentType`, `size`, and `url`.
   * @throws {OmdbError} On validation, network, non-2xx HTTP, API, or non-image/empty response errors.
   *
   * @example
   * ```ts
   * const poster = await omdb.fetchPosterImage({ imdbId: 'tt1285016', height: 600 })
   * console.log(poster.contentType, poster.size)
   * ```
   */
  public async fetchPosterImage(
    options: PosterOptions = {},
  ): Promise<OmdbPosterImage> {
    const requestUrl = this.getPosterUrl(options)
    const response = await this.executeFetch(requestUrl)

    if (!response.ok) {
      const errorMessage = await this.extractHttpErrorMessage(
        response,
        `OMDb Poster API request failed with status ${response.status}`,
      )
      throw new OmdbError(errorMessage, {
        code: 'HTTP_ERROR',
        statusCode: response.status,
      })
    }

    const rawContentType = response.headers.get('content-type')
    const normalizedContentType =
      rawContentType?.split(';')[0]?.trim().toLowerCase() ?? ''

    if (
      normalizedContentType === 'application/json' ||
      normalizedContentType === 'text/json'
    ) {
      let parsed: unknown
      try {
        parsed = await response.json()
      } catch (error) {
        throw new OmdbError(
          `Expected an image response from OMDb Poster API, received "${normalizedContentType}"`,
          {
            code: 'PARSE_ERROR',
            statusCode: response.status,
            cause: error,
          },
        )
      }

      if (isOmdbApiError(parsed)) {
        throw new OmdbError(
          parsed.Error || 'OMDb Poster API returned an error response',
          {
            code: 'API_ERROR',
            statusCode: response.status,
          },
        )
      }

      throw new OmdbError(
        `Expected an image response from OMDb Poster API, received "${normalizedContentType}"`,
        {
          code: 'PARSE_ERROR',
          statusCode: response.status,
        },
      )
    }

    if (
      normalizedContentType.length > 0 &&
      !normalizedContentType.startsWith('image/') &&
      normalizedContentType !== 'application/octet-stream'
    ) {
      throw new OmdbError(
        `Expected an image response from OMDb Poster API, received "${normalizedContentType}"`,
        {
          code: 'PARSE_ERROR',
          statusCode: response.status,
        },
      )
    }

    const data = await response.arrayBuffer()
    if (data.byteLength === 0) {
      throw new OmdbError('OMDb Poster API returned an empty image response', {
        code: 'PARSE_ERROR',
        statusCode: response.status,
      })
    }

    const contentType = normalizedContentType.startsWith('image/')
      ? normalizedContentType
      : (detectImageContentType(data) ??
        (normalizedContentType || 'application/octet-stream'))

    return {
      data,
      contentType,
      size: data.byteLength,
      url: response.url || requestUrl,
    }
  }

  /**
   * Fetches raw poster image bytes from the OMDb Poster API (`img.omdbapi.com`).
   *
   * @remarks
   * The OMDb Poster API is only available to OMDb patrons.
   *
   * @param options - Poster options including `imdbId` and optional `height`.
   * @returns Binary image data as an `ArrayBuffer`.
   * @throws {OmdbError} On validation, network, non-2xx HTTP, API, or non-image/empty response errors.
   *
   * @example
   * ```ts
   * const bytes = await omdb.fetchPoster({ imdbId: 'tt1285016' })
   * ```
   */
  public async fetchPoster(options: PosterOptions = {}): Promise<ArrayBuffer> {
    const poster = await this.fetchPosterImage(options)
    return poster.data
  }

  /**
   * Fetches a poster image as a typed Web `Blob` from the OMDb Poster API (`img.omdbapi.com`).
   *
   * @remarks
   * The OMDb Poster API is only available to OMDb patrons.
   *
   * @param options - Poster options including `imdbId` and optional `height`.
   * @returns Image `Blob` with its resolved MIME `type`.
   * @throws {OmdbError} On validation, network, non-2xx HTTP, API, or non-image/empty response errors.
   *
   * @example
   * ```ts
   * const blob = await omdb.fetchPosterBlob({ imdbId: 'tt1285016', height: 600 })
   * ```
   */
  public async fetchPosterBlob(options: PosterOptions = {}): Promise<Blob> {
    const poster = await this.fetchPosterImage(options)
    return new Blob([poster.data], { type: poster.contentType })
  }

  /**
   * Fetches a poster image and encodes it as a Base64 Data URL (`data:<mime>;base64,...`)
   * ready for use in HTML `<img>` elements or CSS backgrounds.
   *
   * @remarks
   * The OMDb Poster API is only available to OMDb patrons.
   *
   * @param options - Poster options including `imdbId` and optional `height`.
   * @returns Base64-encoded Data URL string.
   * @throws {OmdbError} On validation, network, non-2xx HTTP, API, or non-image/empty response errors.
   *
   * @example
   * ```ts
   * const dataUrl = await omdb.fetchPosterDataUrl({ imdbId: 'tt1285016', height: 600 })
   * ```
   */
  public async fetchPosterDataUrl(
    options: PosterOptions = {},
  ): Promise<string> {
    const poster = await this.fetchPosterImage(options)
    return `data:${poster.contentType};base64,${arrayBufferToBase64(poster.data)}`
  }

  /**
   * Builds the base `URLSearchParams` containing `apikey` and shared optional parameters.
   */
  private createBaseParams(options: OmdbCommonOptions): URLSearchParams {
    const params = new URLSearchParams()
    params.set('apikey', this.apiKey)

    const type = options.type ?? this.defaults.type
    if (type !== undefined) {
      if (!VALID_MEDIA_TYPES.has(type)) {
        throw new OmdbError(
          `type must be one of "movie", "series", or "episode" (received "${String(type)}")`,
          { code: 'VALIDATION_ERROR' },
        )
      }
      params.set('type', type)
    }

    const year = options.year ?? this.defaults.year
    if (year !== undefined && String(year).trim().length > 0) {
      params.set('y', String(year).trim())
    }

    const format = options.format ?? this.defaults.format
    if (format !== undefined) {
      if (!VALID_FORMATS.has(format)) {
        throw new OmdbError(
          `format must be either "json" or "xml" (received "${String(format)}")`,
          { code: 'VALIDATION_ERROR' },
        )
      }
      params.set('r', format)
    }

    const callback = options.callback ?? this.defaults.callback
    if (callback !== undefined && callback.trim().length > 0) {
      params.set('callback', callback.trim())
    }

    const apiVersion = options.apiVersion ?? this.defaults.apiVersion
    if (apiVersion !== undefined && String(apiVersion).trim().length > 0) {
      params.set('v', String(apiVersion).trim())
    }

    return params
  }

  /**
   * Validates and appends the optional `plot` query parameter.
   */
  private appendPlotParam(
    params: URLSearchParams,
    plot: OmdbPlotType | undefined,
  ): void {
    if (plot === undefined) {
      return
    }
    if (!VALID_PLOT_TYPES.has(plot)) {
      throw new OmdbError(
        `plot must be either "short" or "full" (received "${String(plot)}")`,
        { code: 'VALIDATION_ERROR' },
      )
    }
    params.set('plot', plot)
  }

  /**
   * Validates and appends optional `Season` and `Episode` query parameters.
   */
  private appendSeasonEpisodeParams(
    params: URLSearchParams,
    season: number | undefined,
    episode: number | undefined,
  ): void {
    if (episode !== undefined && season === undefined) {
      throw new OmdbError('season is required when episode is specified', {
        code: 'VALIDATION_ERROR',
      })
    }

    if (season !== undefined) {
      params.set('Season', String(validatePositiveInteger(season, 'season')))
    }

    if (episode !== undefined) {
      params.set('Episode', String(validatePositiveInteger(episode, 'episode')))
    }
  }

  /**
   * Appends either `i` (IMDb ID) or `t` (title) for season/episode requests.
   */
  private appendSeriesIdentifier(
    params: URLSearchParams,
    explicitImdbId: string | undefined,
    explicitTitle: string | undefined,
  ): void {
    if (explicitImdbId !== undefined) {
      params.set('i', requireNonEmptyString(explicitImdbId, 'imdbId'))
      return
    }

    if (explicitTitle !== undefined) {
      params.set('t', requireNonEmptyString(explicitTitle, 'title'))
      return
    }

    if (this.defaults.imdbId !== undefined && this.defaults.imdbId.trim().length > 0) {
      params.set('i', this.defaults.imdbId.trim())
      return
    }

    if (this.defaults.title !== undefined && this.defaults.title.trim().length > 0) {
      params.set('t', this.defaults.title.trim())
      return
    }

    throw new OmdbError('Either imdbId or title must be provided', {
      code: 'VALIDATION_ERROR',
    })
  }

  /**
   * Executes an HTTP GET request against the OMDb data API and parses the response.
   */
  private async request<T>(
    params: URLSearchParams,
    options: Pick<OmdbCommonOptions, 'format' | 'callback'>,
  ): Promise<T | string> {
    const url = new URL(this.baseUrl)
    url.search = params.toString()

    const response = await this.executeFetch(url.toString())
    const format = options.format ?? this.defaults.format ?? 'json'
    const callback = options.callback ?? this.defaults.callback
    const expectsRawText =
      format === 'xml' || (callback !== undefined && callback.trim().length > 0)

    if (!response.ok) {
      const errorMessage = await this.extractHttpErrorMessage(response)
      throw new OmdbError(errorMessage, {
        code: 'HTTP_ERROR',
        statusCode: response.status,
      })
    }

    if (expectsRawText) {
      return response.text()
    }

    let data: unknown
    try {
      data = await response.json()
    } catch (error) {
      throw new OmdbError('Failed to parse OMDb API JSON response', {
        code: 'PARSE_ERROR',
        statusCode: response.status,
        cause: error,
      })
    }

    if (isOmdbApiError(data)) {
      throw new OmdbError(data.Error || 'OMDb API returned an error response', {
        code: 'API_ERROR',
        statusCode: response.status,
      })
    }

    return data as T
  }

  /**
   * Invokes the configured `fetch` implementation and wraps transport errors in {@link OmdbError}.
   */
  private async executeFetch(url: string): Promise<Response> {
    try {
      return await this.fetchImpl(url)
    } catch (error) {
      throw new OmdbError('Network request to OMDb API failed', {
        code: 'NETWORK_ERROR',
        cause: error,
      })
    }
  }

  /**
   * Attempts to extract a descriptive error message from a non-2xx OMDb HTTP response.
   */
  private async extractHttpErrorMessage(
    response: Response,
    fallbackMessage = `OMDb API request failed with status ${response.status}`,
  ): Promise<string> {
    try {
      const text = await response.text()
      if (text.trim().length > 0) {
        const parsed: unknown = JSON.parse(text)
        if (isOmdbApiError(parsed) && parsed.Error.trim().length > 0) {
          return parsed.Error
        }
      }
    } catch {
      // Fall back to standard HTTP status error message when body is not JSON.
    }

    return fallbackMessage
  }
}

/**
 * Backwards-compatible alias for {@link Omdb}.
 */
export const OmdbFetch = Omdb
