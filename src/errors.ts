/**
 * Custom error types for the OMDb API SDK.
 *
 * @module errors
 */

/**
 * Categorized error codes thrown by {@link OmdbError}.
 *
 * - `'VALIDATION_ERROR'`: Invalid or missing client configuration or request arguments.
 * - `'NETWORK_ERROR'`: Underlying `fetch` call failed due to network or runtime errors.
 * - `'HTTP_ERROR'`: OMDb returned a non-2xx HTTP status code (e.g. `401 Unauthorized`).
 * - `'API_ERROR'`: OMDb returned a JSON payload with `{ Response: 'False', Error: '...' }`.
 * - `'PARSE_ERROR'`: Response body could not be parsed as valid JSON.
 */
export type OmdbErrorCode =
  | 'VALIDATION_ERROR'
  | 'NETWORK_ERROR'
  | 'HTTP_ERROR'
  | 'API_ERROR'
  | 'PARSE_ERROR'

/**
 * Initialization options for constructing an {@link OmdbError}.
 */
export interface OmdbErrorOptions {
  /** Categorized SDK error code. */
  code: OmdbErrorCode
  /** HTTP status code associated with the failure, when available. */
  statusCode?: number | undefined
  /** Underlying error cause, if any. */
  cause?: unknown
}

/**
 * Error thrown by the OMDb SDK for validation, network, HTTP, parsing, or API errors.
 *
 * @example
 * ```ts
 * try {
 *   await omdb.fetchById({ imdbId: 'tt0000000' })
 * } catch (error) {
 *   if (error instanceof OmdbError) {
 *     console.error(error.code, error.statusCode, error.message)
 *   }
 * }
 * ```
 */
export class OmdbError extends Error {
  /** Categorized SDK error code. */
  public readonly code: OmdbErrorCode

  /** HTTP status code returned by OMDb, if applicable. */
  public readonly statusCode: number | undefined

  /**
   * Creates a new {@link OmdbError}.
   *
   * @param message - Human-readable description of the error.
   * @param options - Structured error metadata including error code, HTTP status, and cause.
   */
  public constructor(message: string, options: OmdbErrorOptions) {
    super(message, options.cause !== undefined ? { cause: options.cause } : undefined)
    this.name = 'OmdbError'
    this.code = options.code
    this.statusCode = options.statusCode
    Object.setPrototypeOf(this, new.target.prototype)
  }
}
