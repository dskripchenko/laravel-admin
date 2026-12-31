import { describe, expect, it, vi } from 'vitest'
import { onSearchRequest, requestSearchOpen } from './shellRequests'

describe('shellRequests: the search', () => {
  it('tells every listener that a plugin asked for the palette', () => {
    const first = vi.fn()
    const second = vi.fn()
    const stopFirst = onSearchRequest(first)
    const stopSecond = onSearchRequest(second)

    requestSearchOpen()

    expect(first).toHaveBeenCalledTimes(1)
    expect(second).toHaveBeenCalledTimes(1)
    stopFirst()
    stopSecond()
  })

  it('stops telling a listener that stopped', () => {
    const listener = vi.fn()
    const stop = onSearchRequest(listener)
    stop()

    requestSearchOpen()

    expect(listener).not.toHaveBeenCalled()
  })

  it('does nothing while no shell listens', () => {
    expect(() => requestSearchOpen()).not.toThrow()
  })

  it('lets a listener stop itself while it is being told', () => {
    const later = vi.fn()
    const stopSelf = onSearchRequest(() => stopSelf())
    const stopLater = onSearchRequest(later)

    requestSearchOpen()

    expect(later).toHaveBeenCalledTimes(1)
    stopLater()
  })
})
