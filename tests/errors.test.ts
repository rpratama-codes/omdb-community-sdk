import { describe, expect, it } from 'vitest'
import { OmdbError } from '../src/index.js'

describe('OmdbError', () => {
  it('sets name, message, code, statusCode, and cause properly', () => {
    const rootCause = new TypeError('socket closed')
    const error = new OmdbError('Request failed', {
      code: 'NETWORK_ERROR',
      statusCode: 503,
      cause: rootCause,
    })

    expect(error).toBeInstanceOf(Error)
    expect(error).toBeInstanceOf(OmdbError)
    expect(error.name).toBe('OmdbError')
    expect(error.message).toBe('Request failed')
    expect(error.code).toBe('NETWORK_ERROR')
    expect(error.statusCode).toBe(503)
    expect(error.cause).toBe(rootCause)
  })

  it('leaves statusCode and cause undefined when omitted', () => {
    const error = new OmdbError('Validation error', {
      code: 'VALIDATION_ERROR',
    })

    expect(error.code).toBe('VALIDATION_ERROR')
    expect(error.statusCode).toBeUndefined()
    expect(error.cause).toBeUndefined()
  })
})
