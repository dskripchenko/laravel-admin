import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { adminEvents, clearAdminEvents } from '../../plugins/events'
import { saveFetchedFile } from './saveFetchedFile'

describe('saveFetchedFile', () => {
  let seen: Array<[string, unknown]>
  const created = vi.fn(() => 'blob:fixture')
  const revoked = vi.fn()
  // jsdom does not navigate to a blob: URL; the anchor's click is a stand-in.
  let click: MockInstance<() => void>

  beforeEach(() => {
    click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
    clearAdminEvents()
    seen = []
    adminEvents.onAny((name, payload) => seen.push([name, payload]))
    created.mockClear()
    revoked.mockClear()
    Object.assign(URL, { createObjectURL: created, revokeObjectURL: revoked })
  })

  afterEach(() => {
    click.mockRestore()
    clearAdminEvents()
    document.body.innerHTML = ''
  })

  it('reports the start before the request and the end after the file is saved', async () => {
    const order: string[] = []
    adminEvents.on('download:start', () => order.push('start'))
    adminEvents.on('download:end', () => order.push('end'))

    await saveFetchedFile(async () => {
      order.push('request')
      return new Blob(['a,b'])
    }, 'users.csv')

    expect(order).toEqual(['start', 'request', 'end'])
    expect(seen.filter(([name]) => name.startsWith('download'))).toEqual([
      ['download:start', {}],
      ['download:end', { ok: true }],
    ])
  })

  it('saves the blob under the given name through an anchor, then cleans up', async () => {
    const clicked: Array<{ download: string; href: string; attached: boolean }> = []
    click.mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push({ download: this.download, href: this.href, attached: document.body.contains(this) })
    })

    await saveFetchedFile(async () => new Blob(['x']), 'users.csv')

    expect(clicked).toEqual([{ download: 'users.csv', href: 'blob:fixture', attached: true }])
    expect(document.querySelector('a[download]')).toBeNull()
    expect(revoked).toHaveBeenCalledWith('blob:fixture')
  })

  it('reports ok: false and rethrows when the request fails', async () => {
    const failure = new Error('server said no')

    await expect(
      saveFetchedFile(async () => {
        throw failure
      }, 'users.csv'),
    ).rejects.toBe(failure)

    expect(seen.filter(([name]) => name.startsWith('download'))).toEqual([
      ['download:start', {}],
      ['download:end', { ok: false }],
    ])
    expect(created).not.toHaveBeenCalled()
  })

  it('puts no name, URL or size into an event', async () => {
    await saveFetchedFile(async () => new Blob(['secret rows']), 'payroll.csv')

    const text = JSON.stringify(seen)
    expect(text).not.toContain('payroll')
    expect(text).not.toContain('blob:')
    expect(text).not.toContain('secret')
  })
})
