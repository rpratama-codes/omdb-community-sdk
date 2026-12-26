import { describe, expect, expectTypeOf, it, vi } from 'vitest'
import {
  OMDB_BASE_URL,
  OMDB_POSTER_BASE_URL,
  Omdb,
  OmdbError,
  OmdbFetch,
  type FetchImplementation,
  type OmdbDetailResponse,
  type OmdbEpisodeResponse,
  type OmdbPosterImage,
  type OmdbSearchResponse,
  type OmdbSeasonResponse,
} from '../src/index.js'

const SAMPLE_MOVIE: OmdbDetailResponse = {
  Title: 'The Social Network',
  Year: '2010',
  Rated: 'PG-13',
  Released: '01 Oct 2010',
  Runtime: '120 min',
  Genre: 'Biography, Drama',
  Director: 'David Fincher',
  Writer: 'Aaron Sorkin, Ben Mezrich',
  Actors: 'Jesse Eisenberg, Andrew Garfield, Justin Timberlake',
  Plot: 'As Harvard student Mark Zuckerberg creates the social networking site...',
  Language: 'English, French',
  Country: 'United States',
  Awards: 'Won 3 Oscars. 173 wins & 186 nominations total',
  Poster: 'https://m.media-amazon.com/images/M/sample.jpg',
  Ratings: [
    { Source: 'Internet Movie Database', Value: '7.8/10' },
    { Source: 'Rotten Tomatoes', Value: '96%' },
    { Source: 'Metacritic', Value: '95/100' },
  ],
  Metascore: '95',
  imdbRating: '7.8',
  imdbVotes: '750,000',
  imdbID: 'tt1285016',
  Type: 'movie',
  DVD: '11 Jan 2011',
  BoxOffice: '$96,962,694',
  Production: 'N/A',
  Website: 'N/A',
  Response: 'True',
}

const SAMPLE_SEARCH: OmdbSearchResponse = {
  Search: [
    {
      Title: 'Batman Begins',
      Year: '2005',
      imdbID: 'tt0372784',
      Type: 'movie',
      Poster: 'https://m.media-amazon.com/images/M/batman.jpg',
    },
  ],
  totalResults: '520',
  Response: 'True',
}

const SAMPLE_SEASON: OmdbSeasonResponse = {
  Title: 'Game of Thrones',
  Season: '1',
  totalSeasons: '8',
  Episodes: [
    {
      Title: 'Winter Is Coming',
      Released: '2011-04-17',
      Episode: '1',
      imdbRating: '8.9',
      imdbID: 'tt1480055',
    },
  ],
  Response: 'True',
}

const SAMPLE_EPISODE: OmdbEpisodeResponse = {
  ...SAMPLE_MOVIE,
  Title: 'Winter Is Coming',
  Year: '2011',
  imdbID: 'tt1480055',
  Type: 'episode',
  Season: '1',
  Episode: '1',
  seriesID: 'tt0944947',
}

function createJsonFetchMock(
  payload: unknown,
  status = 200,
): { mock: ReturnType<typeof vi.fn<FetchImplementation>>; getLastUrl: () => URL } {
  const mock = vi.fn<FetchImplementation>(async () => {
    return new Response(JSON.stringify(payload), {
      status,
      headers: { 'content-type': 'application/json' },
    })
  })

  return {
    mock,
    getLastUrl: () => {
      const firstArg = mock.mock.calls[0]?.[0]
      expect(typeof firstArg).toBe('string')
      return new URL(firstArg as string)
    },
  }
}

function createTextFetchMock(
  body: string,
  status = 200,
  contentType = 'text/xml',
): { mock: ReturnType<typeof vi.fn<FetchImplementation>>; getLastUrl: () => URL } {
  const mock = vi.fn<FetchImplementation>(async () => {
    return new Response(body, {
      status,
      headers: { 'content-type': contentType },
    })
  })

  return {
    mock,
    getLastUrl: () => {
      const firstArg = mock.mock.calls[0]?.[0]
      expect(typeof firstArg).toBe('string')
      return new URL(firstArg as string)
    },
  }
}

describe('Omdb constructor & exports', () => {
  it('exports OmdbFetch as a backwards-compatible alias of Omdb', () => {
    expect(OmdbFetch).toBe(Omdb)
    expect(OMDB_BASE_URL).toBe('https://www.omdbapi.com/')
    expect(OMDB_POSTER_BASE_URL).toBe('https://img.omdbapi.com/')
  })

  it('throws VALIDATION_ERROR when apiKey is missing or whitespace', () => {
    expect(() => new Omdb({ apiKey: '' })).toThrowError(OmdbError)
    expect(() => new Omdb({ apiKey: '   ' })).toThrowError(
      /apiKey must be a non-empty string/,
    )
    expect(() => new Omdb(null as unknown as { apiKey: string })).toThrowError(
      OmdbError,
    )
  })

  it('throws VALIDATION_ERROR when baseUrl, posterBaseUrl, or posterHeight is invalid', () => {
    expect(
      () => new Omdb({ apiKey: 'test-key', baseUrl: 'not-a-valid-url' }),
    ).toThrowError(/baseUrl must be a valid URL/)

    expect(
      () => new Omdb({ apiKey: 'test-key', posterBaseUrl: ':::invalid' }),
    ).toThrowError(/posterBaseUrl must be a valid URL/)

    expect(
      () => new Omdb({ apiKey: 'test-key', posterHeight: 0 }),
    ).toThrowError(/posterHeight must be an integer/)

    expect(
      () => new Omdb({ apiKey: 'test-key', posterHeight: 120.5 }),
    ).toThrowError(/posterHeight must be an integer/)
  })

  it('falls back to globalThis.fetch when custom fetch is not provided', async () => {
    const globalFetchMock = vi.fn<FetchImplementation>(async () => {
      return new Response(JSON.stringify(SAMPLE_MOVIE), { status: 200 })
    })
    vi.stubGlobal('fetch', globalFetchMock)

    const omdb = new Omdb({ apiKey: 'global-key' })
    const result = await omdb.fetchById({ imdbId: 'tt1285016' })

    expect(result.Title).toBe('The Social Network')
    expect(globalFetchMock).toHaveBeenCalledTimes(1)
  })
})

describe('Omdb.fetchById', () => {
  it('fetches movie details using constructor defaults and all query parameters', async () => {
    const { mock, getLastUrl } = createJsonFetchMock(SAMPLE_MOVIE)
    const omdb = new Omdb({
      apiKey: 'secret-key',
      imdbId: 'tt1285016',
      type: 'movie',
      year: 2010,
      plot: 'full',
      format: 'json',
      apiVersion: 1,
      fetch: mock,
    })

    const data = await omdb.fetchById()
    const url = getLastUrl()

    expect(data).toEqual(SAMPLE_MOVIE)
    expect(url.origin).toBe('https://www.omdbapi.com')
    expect(url.searchParams.get('apikey')).toBe('secret-key')
    expect(url.searchParams.get('i')).toBe('tt1285016')
    expect(url.searchParams.get('type')).toBe('movie')
    expect(url.searchParams.get('y')).toBe('2010')
    expect(url.searchParams.get('plot')).toBe('full')
    expect(url.searchParams.get('r')).toBe('json')
    expect(url.searchParams.get('v')).toBe('1')
  })

  it('allows per-call options to override constructor defaults and supports 8-digit IMDb IDs', async () => {
    const { mock, getLastUrl } = createJsonFetchMock(SAMPLE_MOVIE)
    const omdb = new Omdb({
      apiKey: 'secret-key',
      imdbId: 'tt0000001',
      plot: 'short',
      fetch: mock,
    })

    await omdb.fetchById({
      imdbId: 'tt12345678',
      plot: 'full',
      season: 2,
      episode: 5,
    })

    const url = getLastUrl()
    expect(url.searchParams.get('i')).toBe('tt12345678')
    expect(url.searchParams.get('plot')).toBe('full')
    expect(url.searchParams.get('Season')).toBe('2')
    expect(url.searchParams.get('Episode')).toBe('5')
  })

  it('returns raw XML text when format is "xml"', async () => {
    const xmlPayload = '<root response="True"><movie title="The Social Network" /></root>'
    const { mock, getLastUrl } = createTextFetchMock(xmlPayload)
    const omdb = new Omdb({ apiKey: 'secret-key', fetch: mock })

    const xml = await omdb.fetchById({ imdbId: 'tt1285016', format: 'xml' })

    expect(xml).toBe(xmlPayload)
    expect(getLastUrl().searchParams.get('r')).toBe('xml')
  })

  it('returns raw JSONP text when callback is provided', async () => {
    const jsonpPayload = 'handleOmdb({"Title":"The Social Network","Response":"True"})'
    const { mock, getLastUrl } = createTextFetchMock(
      jsonpPayload,
      200,
      'application/javascript',
    )
    const omdb = new Omdb({ apiKey: 'secret-key', fetch: mock })

    const text = await omdb.fetchById({
      imdbId: 'tt1285016',
      callback: 'handleOmdb',
    })

    expect(text).toBe(jsonpPayload)
    expect(getLastUrl().searchParams.get('callback')).toBe('handleOmdb')
  })

  it('throws VALIDATION_ERROR on missing imdbId, invalid options, or episode without season', async () => {
    const { mock } = createJsonFetchMock(SAMPLE_MOVIE)
    const omdb = new Omdb({ apiKey: 'secret-key', fetch: mock })

    await expect(omdb.fetchById()).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    })
    await expect(omdb.fetchById({ imdbId: '   ' })).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    })
    await expect(
      omdb.fetchById({ imdbId: 'tt1285016', episode: 1 }),
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    })
    await expect(
      omdb.fetchById({
        imdbId: 'tt1285016',
        type: 'anime' as unknown as 'movie',
      }),
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    })
    await expect(
      omdb.fetchById({
        imdbId: 'tt1285016',
        plot: 'medium' as unknown as 'short',
      }),
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    })
    await expect(
      omdb.fetchById({
        imdbId: 'tt1285016',
        format: 'yaml' as unknown as 'json',
      }),
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    })
    expect(mock).not.toHaveBeenCalled()
  })
})

describe('Omdb.fetchByTitle', () => {
  it('URL-encodes spaces and special characters in titles', async () => {
    const { mock, getLastUrl } = createJsonFetchMock(SAMPLE_MOVIE)
    const omdb = new Omdb({ apiKey: 'secret-key', fetch: mock })

    const data = await omdb.fetchByTitle({
      title: 'Fast & Furious',
      year: 2009,
      type: 'movie',
      plot: 'short',
    })

    const url = getLastUrl()
    expect(data).toEqual(SAMPLE_MOVIE)
    expect(url.searchParams.get('t')).toBe('Fast & Furious')
    expect(url.search).toContain('t=Fast+%26+Furious')
    expect(url.searchParams.get('y')).toBe('2009')
    expect(url.searchParams.get('type')).toBe('movie')
    expect(url.searchParams.get('plot')).toBe('short')
  })

  it('throws VALIDATION_ERROR when title is missing or blank', async () => {
    const { mock } = createJsonFetchMock(SAMPLE_MOVIE)
    const omdb = new Omdb({ apiKey: 'secret-key', fetch: mock })

    await expect(omdb.fetchByTitle()).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    })
    await expect(omdb.fetchByTitle({ title: '' })).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    })
  })
})

describe('Omdb.fetchSearch', () => {
  it('fetches paginated search results with valid page numbers (1-100)', async () => {
    const { mock, getLastUrl } = createJsonFetchMock(SAMPLE_SEARCH)
    const omdb = new Omdb({ apiKey: 'secret-key', fetch: mock })

    const result = await omdb.fetchSearch({
      search: 'Batman',
      type: 'movie',
      year: 2005,
      page: 2,
    })

    const url = getLastUrl()
    expect(result).toEqual(SAMPLE_SEARCH)
    expect(url.searchParams.get('s')).toBe('Batman')
    expect(url.searchParams.get('type')).toBe('movie')
    expect(url.searchParams.get('y')).toBe('2005')
    expect(url.searchParams.get('page')).toBe('2')
  })

  it('throws VALIDATION_ERROR when search is empty or page is outside 1-100', async () => {
    const { mock } = createJsonFetchMock(SAMPLE_SEARCH)
    const omdb = new Omdb({ apiKey: 'secret-key', fetch: mock })

    await expect(omdb.fetchSearch()).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    })
    await expect(
      omdb.fetchSearch({ search: 'Batman', page: 0 }),
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    })
    await expect(
      omdb.fetchSearch({ search: 'Batman', page: 101 }),
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    })
    await expect(
      omdb.fetchSearch({ search: 'Batman', page: 1.5 }),
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    })
  })
})

describe('Omdb.fetchSeason and Omdb.fetchEpisode', () => {
  it('fetches a season by IMDb ID', async () => {
    const { mock, getLastUrl } = createJsonFetchMock(SAMPLE_SEASON)
    const omdb = new Omdb({ apiKey: 'secret-key', fetch: mock })

    const season = await omdb.fetchSeason({
      imdbId: 'tt0944947',
      season: 1,
    })

    const url = getLastUrl()
    expect(season).toEqual(SAMPLE_SEASON)
    expect(url.searchParams.get('i')).toBe('tt0944947')
    expect(url.searchParams.get('t')).toBeNull()
    expect(url.searchParams.get('Season')).toBe('1')
  })

  it('fetches a season by explicit title even when default imdbId is configured', async () => {
    const { mock, getLastUrl } = createJsonFetchMock(SAMPLE_SEASON)
    const omdb = new Omdb({
      apiKey: 'secret-key',
      imdbId: 'tt0000001',
      fetch: mock,
    })

    await omdb.fetchSeason({ title: 'Game of Thrones', season: 2 })

    const url = getLastUrl()
    expect(url.searchParams.get('t')).toBe('Game of Thrones')
    expect(url.searchParams.get('i')).toBeNull()
    expect(url.searchParams.get('Season')).toBe('2')
  })

  it('fetches a specific episode with plot option', async () => {
    const { mock, getLastUrl } = createJsonFetchMock(SAMPLE_EPISODE)
    const omdb = new Omdb({
      apiKey: 'secret-key',
      title: 'Game of Thrones',
      fetch: mock,
    })

    const episode = await omdb.fetchEpisode({
      season: 1,
      episode: 1,
      plot: 'full',
    })

    const url = getLastUrl()
    expect(episode).toEqual(SAMPLE_EPISODE)
    expect(url.searchParams.get('t')).toBe('Game of Thrones')
    expect(url.searchParams.get('Season')).toBe('1')
    expect(url.searchParams.get('Episode')).toBe('1')
    expect(url.searchParams.get('plot')).toBe('full')
  })

  it('validates required series identifier, season, and episode numbers', async () => {
    const { mock } = createJsonFetchMock(SAMPLE_SEASON)
    const omdb = new Omdb({ apiKey: 'secret-key', fetch: mock })

    await expect(omdb.fetchSeason({ season: 1 })).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    })
    await expect(
      omdb.fetchSeason({ imdbId: 'tt0944947' }),
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    })
    await expect(
      omdb.fetchSeason({ imdbId: 'tt0944947', season: 0 }),
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    })
    await expect(
      omdb.fetchEpisode({ imdbId: 'tt0944947', season: 1 }),
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    })
    await expect(
      omdb.fetchEpisode({ imdbId: 'tt0944947', season: 1, episode: -2 }),
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    })
  })
})

describe('Omdb Poster API', () => {
  it('builds poster URLs with apikey, imdbId, and optional height', () => {
    const omdb = new Omdb({
      apiKey: 'patron-key',
      imdbId: 'tt1285016',
    })

    const defaultUrl = new URL(omdb.getPosterUrl())
    expect(defaultUrl.origin).toBe('https://img.omdbapi.com')
    expect(defaultUrl.searchParams.get('apikey')).toBe('patron-key')
    expect(defaultUrl.searchParams.get('i')).toBe('tt1285016')
    expect(defaultUrl.searchParams.get('h')).toBeNull()

    const sizedUrl = new URL(omdb.getPosterUrl({ imdbId: 'tt0372784', height: 600 }))
    expect(sizedUrl.searchParams.get('i')).toBe('tt0372784')
    expect(sizedUrl.searchParams.get('h')).toBe('600')
  })

  it('throws VALIDATION_ERROR on missing imdbId or invalid height', () => {
    const omdb = new Omdb({ apiKey: 'patron-key' })

    expect(() => omdb.getPosterUrl()).toThrowError(OmdbError)
    expect(() =>
      omdb.getPosterUrl({ imdbId: 'tt1285016', height: 0 }),
    ).toThrowError(/height must be an integer/)
  })

  it('fetches binary poster data and handles HTTP errors', async () => {
    const bytes = new Uint8Array([137, 80, 78, 71])
    const successFetch = vi.fn<FetchImplementation>(async () => {
      return new Response(bytes, {
        status: 200,
        headers: { 'content-type': 'image/png' },
      })
    })

    const omdb = new Omdb({ apiKey: 'patron-key', fetch: successFetch })
    const buffer = await omdb.fetchPoster({ imdbId: 'tt1285016', height: 300 })

    expect(new Uint8Array(buffer)).toEqual(bytes)

    const notFoundFetch = vi.fn<FetchImplementation>(async () => {
      return new Response('Not Found', { status: 404 })
    })
    const omdbFail = new Omdb({ apiKey: 'patron-key', fetch: notFoundFetch })

    await expect(
      omdbFail.fetchPoster({ imdbId: 'tt9999999' }),
    ).rejects.toMatchObject({
      code: 'HTTP_ERROR',
      statusCode: 404,
    })
  })

  it('uses constructor posterHeight as default and allows per-call override', () => {
    const omdb = new Omdb({
      apiKey: 'patron-key',
      imdbId: 'tt1285016',
      posterHeight: 600,
    })

    const defaultSizedUrl = new URL(omdb.getPosterUrl())
    expect(defaultSizedUrl.searchParams.get('h')).toBe('600')

    const overriddenUrl = new URL(omdb.getPosterUrl({ height: 1200 }))
    expect(overriddenUrl.searchParams.get('h')).toBe('1200')
  })

  it('fetches structured poster image metadata via fetchPosterImage', async () => {
    const jpegBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10])
    const mockFetch = vi.fn<FetchImplementation>(async () => {
      return new Response(jpegBytes, {
        status: 200,
        headers: { 'content-type': 'image/jpeg; charset=binary' },
      })
    })

    const omdb = new Omdb({
      apiKey: 'patron-key',
      posterHeight: 600,
      fetch: mockFetch,
    })

    const image = await omdb.fetchPosterImage({ imdbId: 'tt1285016' })
    expectTypeOf(image).toEqualTypeOf<OmdbPosterImage>()
    expect(new Uint8Array(image.data)).toEqual(jpegBytes)
    expect(image.contentType).toBe('image/jpeg')
    expect(image.size).toBe(jpegBytes.byteLength)
    expect(image.url).toBe(
      'https://img.omdbapi.com/?apikey=patron-key&i=tt1285016&h=600',
    )
  })

  it('infers image MIME type from magic bytes when content-type is omitted or generic', async () => {
    const cases: Array<{ bytes: Uint8Array<ArrayBuffer>; expected: string }> = [
      { bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d]), expected: 'image/png' },
      { bytes: new Uint8Array([0xff, 0xd8, 0xff, 0xdb]), expected: 'image/jpeg' },
      { bytes: new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]), expected: 'image/gif' },
      {
        bytes: new Uint8Array([
          0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
        ]),
        expected: 'image/webp',
      },
      { bytes: new Uint8Array([0x01, 0x02, 0x03]), expected: 'application/octet-stream' },
    ]

    for (const testCase of cases) {
      const mockFetch = vi.fn<FetchImplementation>(async () => {
        return new Response(testCase.bytes, { status: 200 })
      })
      const omdb = new Omdb({ apiKey: 'patron-key', fetch: mockFetch })
      const image = await omdb.fetchPosterImage({ imdbId: 'tt1285016' })
      expect(image.contentType).toBe(testCase.expected)
    }

    const octetFetch = vi.fn<FetchImplementation>(async () => {
      return new Response(new Uint8Array([0x89, 0x50, 0x4e, 0x47]), {
        status: 200,
        headers: { 'content-type': 'application/octet-stream' },
      })
    })
    const omdbOctet = new Omdb({ apiKey: 'patron-key', fetch: octetFetch })
    const detected = await omdbOctet.fetchPosterImage({ imdbId: 'tt1285016' })
    expect(detected.contentType).toBe('image/png')
  })

  it('fetches poster as Blob via fetchPosterBlob', async () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a])
    const mockFetch = vi.fn<FetchImplementation>(async () => {
      return new Response(pngBytes, {
        status: 200,
        headers: { 'content-type': 'image/png' },
      })
    })

    const omdb = new Omdb({ apiKey: 'patron-key', fetch: mockFetch })
    const blob = await omdb.fetchPosterBlob({ imdbId: 'tt1285016' })

    expectTypeOf(blob).toEqualTypeOf<Blob>()
    expect(blob).toBeInstanceOf(Blob)
    expect(blob.type).toBe('image/png')
    expect(blob.size).toBe(pngBytes.byteLength)
    expect(new Uint8Array(await blob.arrayBuffer())).toEqual(pngBytes)
  })

  it('fetches poster as Base64 Data URL via fetchPosterDataUrl (including large payloads)', async () => {
    const largeBytes = new Uint8Array(40_000)
    largeBytes[0] = 0xff
    largeBytes[1] = 0xd8
    largeBytes[2] = 0xff
    for (let i = 3; i < largeBytes.length; i++) {
      largeBytes[i] = i % 251
    }

    const mockFetch = vi.fn<FetchImplementation>(async () => {
      return new Response(largeBytes, {
        status: 200,
        headers: { 'content-type': 'image/jpeg' },
      })
    })

    const omdb = new Omdb({ apiKey: 'patron-key', fetch: mockFetch })
    const dataUrl = await omdb.fetchPosterDataUrl({ imdbId: 'tt1285016' })

    expectTypeOf(dataUrl).toEqualTypeOf<string>()
    expect(dataUrl.startsWith('data:image/jpeg;base64,')).toBe(true)

    const base64Part = dataUrl.slice('data:image/jpeg;base64,'.length)
    const decoded = Uint8Array.from(globalThis.atob(base64Part), (ch) =>
      ch.charCodeAt(0),
    )
    expect(decoded).toEqual(largeBytes)
  })

  it('validates Poster API error responses, non-image responses, and empty bodies', async () => {
    const unauthorizedFetch = vi.fn<FetchImplementation>(async () => {
      return new Response(
        JSON.stringify({ Response: 'False', Error: 'Invalid API key!' }),
        { status: 401, headers: { 'content-type': 'application/json' } },
      )
    })
    const omdb401 = new Omdb({ apiKey: 'bad-key', fetch: unauthorizedFetch })
    await expect(
      omdb401.fetchPosterImage({ imdbId: 'tt1285016' }),
    ).rejects.toMatchObject({
      code: 'HTTP_ERROR',
      statusCode: 401,
      message: 'Invalid API key!',
    })

    const apiErrorFetch = vi.fn<FetchImplementation>(async () => {
      return new Response(
        JSON.stringify({ Response: 'False', Error: 'Poster not found!' }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      )
    })
    const omdbApiError = new Omdb({ apiKey: 'patron-key', fetch: apiErrorFetch })
    await expect(
      omdbApiError.fetchPosterImage({ imdbId: 'tt1285016' }),
    ).rejects.toMatchObject({
      code: 'API_ERROR',
      statusCode: 200,
      message: 'Poster not found!',
    })

    const htmlFetch = vi.fn<FetchImplementation>(async () => {
      return new Response('<html>Error</html>', {
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8' },
      })
    })
    const omdbHtml = new Omdb({ apiKey: 'patron-key', fetch: htmlFetch })
    await expect(
      omdbHtml.fetchPosterImage({ imdbId: 'tt1285016' }),
    ).rejects.toMatchObject({
      code: 'PARSE_ERROR',
      statusCode: 200,
      message: 'Expected an image response from OMDb Poster API, received "text/html"',
    })

    const brokenJsonFetch = vi.fn<FetchImplementation>(async () => {
      return new Response('{invalid', {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    })
    const omdbBrokenJson = new Omdb({
      apiKey: 'patron-key',
      fetch: brokenJsonFetch,
    })
    await expect(
      omdbBrokenJson.fetchPosterImage({ imdbId: 'tt1285016' }),
    ).rejects.toMatchObject({
      code: 'PARSE_ERROR',
      statusCode: 200,
    })

    const emptyFetch = vi.fn<FetchImplementation>(async () => {
      return new Response(new Uint8Array(0), {
        status: 200,
        headers: { 'content-type': 'image/jpeg' },
      })
    })
    const omdbEmpty = new Omdb({ apiKey: 'patron-key', fetch: emptyFetch })
    await expect(
      omdbEmpty.fetchPosterImage({ imdbId: 'tt1285016' }),
    ).rejects.toMatchObject({
      code: 'PARSE_ERROR',
      statusCode: 200,
      message: 'OMDb Poster API returned an empty image response',
    })
  })
})

describe('Omdb error handling', () => {
  it('throws API_ERROR when OMDb returns Response: "False" on HTTP 200', async () => {
    const { mock } = createJsonFetchMock({
      Response: 'False',
      Error: 'Movie not found!',
    })
    const omdb = new Omdb({ apiKey: 'secret-key', fetch: mock })

    await expect(
      omdb.fetchByTitle({ title: 'Nonexistent Movie 99999' }),
    ).rejects.toMatchObject({
      name: 'OmdbError',
      code: 'API_ERROR',
      statusCode: 200,
      message: 'Movie not found!',
    })
  })

  it('throws HTTP_ERROR with OMDb error message on 401 Unauthorized JSON body', async () => {
    const { mock } = createJsonFetchMock(
      { Response: 'False', Error: 'Invalid API key!' },
      401,
    )
    const omdb = new Omdb({ apiKey: 'bad-key', fetch: mock })

    await expect(omdb.fetchById({ imdbId: 'tt1285016' })).rejects.toMatchObject({
      code: 'HTTP_ERROR',
      statusCode: 401,
      message: 'Invalid API key!',
    })
  })

  it('throws HTTP_ERROR with fallback message when error body is not JSON', async () => {
    const { mock } = createTextFetchMock('Internal Server Error', 500, 'text/plain')
    const omdb = new Omdb({ apiKey: 'secret-key', fetch: mock })

    await expect(omdb.fetchById({ imdbId: 'tt1285016' })).rejects.toMatchObject({
      code: 'HTTP_ERROR',
      statusCode: 500,
      message: 'OMDb API request failed with status 500',
    })
  })

  it('throws PARSE_ERROR when response body is invalid JSON', async () => {
    const { mock } = createTextFetchMock('{broken json', 200, 'application/json')
    const omdb = new Omdb({ apiKey: 'secret-key', fetch: mock })

    await expect(omdb.fetchById({ imdbId: 'tt1285016' })).rejects.toMatchObject({
      code: 'PARSE_ERROR',
      statusCode: 200,
    })
  })

  it('throws NETWORK_ERROR when fetch rejects', async () => {
    const networkFailure = new TypeError('fetch failed')
    const failingFetch = vi.fn<FetchImplementation>(async () => {
      throw networkFailure
    })
    const omdb = new Omdb({ apiKey: 'secret-key', fetch: failingFetch })

    await expect(omdb.fetchById({ imdbId: 'tt1285016' })).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
      cause: networkFailure,
    })
  })

  it('uses fallback message when OMDb API error response has an empty Error field', async () => {
    const { mock } = createJsonFetchMock({ Response: 'False', Error: '' })
    const omdb = new Omdb({ apiKey: 'secret-key', fetch: mock })

    await expect(omdb.fetchById({ imdbId: 'tt1285016' })).rejects.toMatchObject({
      code: 'API_ERROR',
      message: 'OMDb API returned an error response',
    })
  })
})

describe('Omdb custom endpoints, defaults, and return type inference', () => {
  it('supports custom baseUrl and posterBaseUrl overrides', async () => {
    const { mock, getLastUrl } = createJsonFetchMock(SAMPLE_MOVIE)
    const omdb = new Omdb({
      apiKey: 'secret-key',
      baseUrl: 'https://proxy.example.com/omdb/',
      posterBaseUrl: 'https://proxy.example.com/poster/',
      fetch: mock,
    })

    await omdb.fetchById({ imdbId: 'tt1285016' })
    expect(getLastUrl().origin).toBe('https://proxy.example.com')
    expect(getLastUrl().pathname).toBe('/omdb/')

    const posterUrl = new URL(omdb.getPosterUrl({ imdbId: 'tt1285016' }))
    expect(posterUrl.origin).toBe('https://proxy.example.com')
    expect(posterUrl.pathname).toBe('/poster/')
  })

  it('supports constructor defaults for fetchSeason and fetchEpisode XML/JSONP responses', async () => {
    const xml = '<root response="True" />'
    const { mock, getLastUrl } = createTextFetchMock(xml)
    const omdb = new Omdb({
      apiKey: 'secret-key',
      imdbId: 'tt0944947',
      fetch: mock,
    })

    const seasonXml = await omdb.fetchSeason({ season: 1, format: 'xml' })
    expect(seasonXml).toBe(xml)
    expectTypeOf(seasonXml).toEqualTypeOf<string>()
    expect(getLastUrl().searchParams.get('i')).toBe('tt0944947')
    expect(getLastUrl().searchParams.get('r')).toBe('xml')
  })

  it('throws VALIDATION_ERROR when fetchEpisode is called without season', async () => {
    const { mock } = createJsonFetchMock(SAMPLE_EPISODE)
    const omdb = new Omdb({ apiKey: 'secret-key', fetch: mock })

    await expect(
      omdb.fetchEpisode({ imdbId: 'tt0944947', episode: 1 }),
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    })
  })

  it('narrows return types accurately for JSON vs XML/JSONP overloads', async () => {
    const { mock: jsonMock } = createJsonFetchMock(SAMPLE_MOVIE)
    const { mock: searchMock } = createJsonFetchMock(SAMPLE_SEARCH)
    const { mock: xmlMock } = createTextFetchMock('<root />')

    const omdbJson = new Omdb({ apiKey: 'k', fetch: jsonMock })
    const omdbSearch = new Omdb({ apiKey: 'k', fetch: searchMock })
    const omdbXml = new Omdb({ apiKey: 'k', fetch: xmlMock })

    const detail = await omdbJson.fetchById({ imdbId: 'tt1285016' })
    expectTypeOf(detail).toEqualTypeOf<OmdbDetailResponse>()

    const search = await omdbSearch.fetchSearch({ search: 'Batman' })
    expectTypeOf(search).toEqualTypeOf<OmdbSearchResponse>()

    const xml = await omdbXml.fetchSearch({ search: 'Batman', format: 'xml' })
    expectTypeOf(xml).toEqualTypeOf<string>()

    const jsonp = await omdbXml.fetchByTitle({ title: 'Batman', callback: 'cb' })
    expectTypeOf(jsonp).toEqualTypeOf<string>()
  })
})
