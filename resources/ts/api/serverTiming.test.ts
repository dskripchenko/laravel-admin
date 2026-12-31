import { describe, expect, it } from 'vitest'
import { AxiosHeaders } from 'axios'
import { MAX_SERVER_TIMING_LENGTH, parseServerTiming, serverTimingOf } from './serverTiming'

describe('parseServerTiming', () => {
  it('reads the application, the database with its query count, and the http calls', () => {
    const header = 'app;dur=412.34, db;desc="db x5";dur=120.46, http;dur=80, cache;dur=3.0'

    expect(parseServerTiming(header)).toEqual({ total: 412.3, db: 120.5, dbCount: 5, http: 80 })
  })

  it('gives the total alone when the header has the application metric alone', () => {
    expect(parseServerTiming('app;dur=250.0')).toEqual({ total: 250 })
  })

  it('does not depend on the order of the parameters', () => {
    expect(parseServerTiming('db;dur=10;desc="db x2", app;dur=40;desc="app"')).toEqual({
      total: 40,
      db: 10,
      dbCount: 2,
    })
  })

  it('takes the key of a parameter in any case', () => {
    expect(parseServerTiming('app;DUR=40, db;Desc="db x9";Dur=7')).toEqual({ total: 40, db: 7, dbCount: 9 })
  })

  it('gives no timing without the application metric', () => {
    expect(parseServerTiming('db;desc="db x5";dur=120.5, http;dur=80')).toBeUndefined()
  })

  it('gives no timing for something that is not a header', () => {
    expect(parseServerTiming(undefined)).toBeUndefined()
    expect(parseServerTiming(null)).toBeUndefined()
    expect(parseServerTiming(42)).toBeUndefined()
    expect(parseServerTiming('')).toBeUndefined()
  })

  it('leaves out the query count when the description has no count', () => {
    expect(parseServerTiming('app;dur=40, db;dur=10')).toEqual({ total: 40, db: 10 })
    expect(parseServerTiming('app;dur=40, db;desc="queries";dur=10')).toEqual({ total: 40, db: 10 })
  })

  it('takes only the number from a description and nothing else', () => {
    const timing = parseServerTiming('app;dur=40, db;desc="select * from users x3 -- secret";dur=10')

    expect(timing).toEqual({ total: 40, db: 10, dbCount: 3 })
    expect(JSON.stringify(timing)).not.toContain('secret')
  })

  it('does not split a description at a comma inside the quotes', () => {
    expect(parseServerTiming('db;desc="a, app;dur=1, x2";dur=10, app;dur=40')).toEqual({
      total: 40,
      db: 10,
      dbCount: 2,
    })
  })

  it('passes over a metric that is not one of the three', () => {
    const timing = parseServerTiming('cache;dur=5, app;dur=40, view;desc="/secret/path";dur=9')

    expect(timing).toEqual({ total: 40 })
    expect(Object.keys(timing!)).toEqual(['total'])
  })

  it('takes the first usable metric of a name', () => {
    expect(parseServerTiming('app;dur=bad, app;dur=40, app;dur=99')).toEqual({ total: 40 })
  })

  it.each(['abc', '-5', '+5', '1e3', 'Infinity', 'NaN', '', '1.', '.5', '12345678901'])(
    'rejects the duration "%s"',
    (value) => {
      expect(parseServerTiming(`app;dur=${value}`)).toBeUndefined()
      expect(parseServerTiming(`app;dur=40, http;dur=${value}`)).toEqual({ total: 40 })
    },
  )

  it('does not read a header longer than the limit', () => {
    const padding = ', cache;dur=1'.repeat(Math.ceil(MAX_SERVER_TIMING_LENGTH / 12))
    const header = `app;dur=40${padding}`

    expect(header.length).toBeGreaterThan(MAX_SERVER_TIMING_LENGTH)
    expect(parseServerTiming(header)).toBeUndefined()
    expect(parseServerTiming(header.slice(0, MAX_SERVER_TIMING_LENGTH))).toEqual({ total: 40 })
  })
})

describe('serverTimingOf', () => {
  it('reads AxiosHeaders in any case of the name', () => {
    expect(serverTimingOf(new AxiosHeaders({ 'server-timing': 'app;dur=40' }))).toEqual({ total: 40 })
    expect(serverTimingOf(new AxiosHeaders({ 'Server-Timing': 'app;dur=41' }))).toEqual({ total: 41 })
  })

  it('reads a plain object in any case of the name', () => {
    expect(serverTimingOf({ 'SERVER-TIMING': 'app;dur=42' })).toEqual({ total: 42 })
  })

  it('joins a header that came as several values', () => {
    expect(serverTimingOf({ 'server-timing': ['app;dur=40', 'db;desc="db x1";dur=5'] })).toEqual({
      total: 40,
      db: 5,
      dbCount: 1,
    })
  })

  it('gives nothing without the header or without headers', () => {
    expect(serverTimingOf(new AxiosHeaders({ 'x-other': '1' }))).toBeUndefined()
    expect(serverTimingOf(undefined)).toBeUndefined()
    expect(serverTimingOf(null)).toBeUndefined()
    expect(serverTimingOf('app;dur=40')).toBeUndefined()
  })
})
