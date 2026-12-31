/**
 * The `timing` field of `request:end`: what the server says about its own
 * time, read from the `Server-Timing` header of the answer.
 *
 * Only three metrics are read (`app`, `db` with the number of queries in its
 * description, `http`) and only as numbers. Any other metric and every
 * description text is dropped, so the field carries no address, no name and no
 * query text: the events of the frontend API carry numbers, never values.
 */

import type { RequestTiming } from '../plugins/events'

/** A longer header is not read: the field is a few numbers, not a place for a log. */
export const MAX_SERVER_TIMING_LENGTH = 2000

const WANTED = new Set(['app', 'db', 'http'])
// Digits with an optional fraction: no sign, no exponent, no "Infinity".
const DURATION = /^\d{1,9}(?:\.\d{1,6})?$/
const QUERY_COUNT = /\bx(\d{1,6})\b/

interface Metric {
  dur: number
  desc: string | undefined
}

/** Splits at `separator` outside of a quoted string (a description may hold a comma). */
function splitOutsideQuotes(source: string, separator: string): string[] {
  const parts: string[] = []
  let current = ''
  let quoted = false
  for (let i = 0; i < source.length; i++) {
    const char = source.charAt(i)
    if (quoted && char === '\\') {
      current += char + source.charAt(i + 1)
      i++
      continue
    }
    if (char === '"') quoted = !quoted
    if (char === separator && !quoted) {
      parts.push(current)
      current = ''
      continue
    }
    current += char
  }
  parts.push(current)
  return parts
}

function unquote(value: string): string {
  if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) {
    return value.slice(1, -1).replace(/\\(.)/g, '$1')
  }
  return value
}

/** To a tenth of a millisecond: the header has more digits than a reply can use. */
const tenth = (value: number): number => Math.round(value * 10) / 10

function metricsOf(header: string): Map<string, Metric> {
  const metrics = new Map<string, Metric>()
  for (const entry of splitOutsideQuotes(header, ',')) {
    const [rawName, ...params] = splitOutsideQuotes(entry, ';')
    const name = (rawName ?? '').trim()
    // The first usable metric of a name wins.
    if (!WANTED.has(name) || metrics.has(name)) continue
    let dur: number | undefined
    let desc: string | undefined
    for (const param of params) {
      const at = param.indexOf('=')
      if (at < 0) continue
      const key = param.slice(0, at).trim().toLowerCase()
      const value = param.slice(at + 1).trim()
      if (key === 'dur' && DURATION.test(value)) dur = tenth(Number(value))
      else if (key === 'desc') desc = unquote(value)
    }
    if (dur !== undefined) metrics.set(name, { dur, desc })
  }
  return metrics
}

/**
 * Reads a `Server-Timing` header value. Without the `app` metric there is no
 * total and so no timing at all; `db`, `dbCount` and `http` are there only
 * when the server sent them (a guest, or the `total` mode of the telemetry
 * package, gets `app` alone).
 */
export function parseServerTiming(header: unknown): RequestTiming | undefined {
  if (typeof header !== 'string' || header.length > MAX_SERVER_TIMING_LENGTH) return undefined
  const metrics = metricsOf(header)
  const app = metrics.get('app')
  if (app === undefined) return undefined

  const timing: RequestTiming = { total: app.dur }
  const db = metrics.get('db')
  if (db !== undefined) {
    timing.db = db.dur
    const count = db.desc === undefined ? null : QUERY_COUNT.exec(db.desc)
    if (count !== null) timing.dbCount = Number(count[1])
  }
  const http = metrics.get('http')
  if (http !== undefined) timing.http = http.dur
  return timing
}

/** The timing of an answer, from the headers axios gives (a plain object or AxiosHeaders). */
export function serverTimingOf(headers: unknown): RequestTiming | undefined {
  if (headers === null || typeof headers !== 'object') return undefined
  const h = headers as { get?: (key: string) => unknown } & Record<string, unknown>
  let raw: unknown
  if (typeof h.get === 'function') raw = h.get('Server-Timing')
  else {
    const key = Object.keys(h).find((k) => k.toLowerCase() === 'server-timing')
    raw = key === undefined ? undefined : h[key]
  }
  return parseServerTiming(Array.isArray(raw) ? raw.join(', ') : raw)
}
