import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetShimState } from '../setup'

const activityApi = { getActivity: vi.fn() }
vi.mock('~/api/activity', () => activityApi)

const listeners: Record<string, () => void> = {}
const doc = {
  visibilityState: 'visible',
  addEventListener: vi.fn((type: string, fn: () => void) => { listeners[type] = fn }),
  removeEventListener: vi.fn((type: string) => { delete listeners[type] }),
}
vi.stubGlobal('document', doc)

const { useActivity } = await import('~/composables/useActivity')

beforeEach(() => {
  resetShimState()
  vi.useFakeTimers()
  activityApi.getActivity.mockReset().mockResolvedValue({ newOffers: 2, acceptedOffers: 0 })
  doc.visibilityState = 'visible'
})

afterEach(() => {
  const a = useActivity()
  a.stopPolling()
  a.stopPolling()
  vi.useRealTimers()
})

describe('useActivity', () => {
  it('loads at once, then polls every minute with a single timer for all subscribers', async () => {
    const a = useActivity()
    a.startPolling()
    useActivity().startPolling()
    await vi.advanceTimersByTimeAsync(0)
    expect(a.summary.value).toEqual({ newOffers: 2, acceptedOffers: 0 })
    expect(activityApi.getActivity).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(activityApi.getActivity).toHaveBeenCalledTimes(2)
  })

  it('skips polls while the tab is hidden and refreshes when it becomes visible', async () => {
    const a = useActivity()
    a.startPolling()
    await vi.advanceTimersByTimeAsync(0)
    doc.visibilityState = 'hidden'
    await vi.advanceTimersByTimeAsync(120_000)
    expect(activityApi.getActivity).toHaveBeenCalledTimes(1)
    doc.visibilityState = 'visible'
    listeners.visibilitychange?.()
    await vi.advanceTimersByTimeAsync(0)
    expect(activityApi.getActivity).toHaveBeenCalledTimes(2)
  })

  it('stops only when the last subscriber leaves', async () => {
    const a = useActivity()
    a.startPolling()
    a.startPolling()
    a.stopPolling()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(activityApi.getActivity).toHaveBeenCalledTimes(2)
    a.stopPolling()
    await vi.advanceTimersByTimeAsync(180_000)
    expect(activityApi.getActivity).toHaveBeenCalledTimes(2)
    expect(listeners.visibilitychange).toBeUndefined()
  })

  it('keeps the last value when a poll fails, and reset() clears it on sign-out', async () => {
    const a = useActivity()
    await a.refresh()
    activityApi.getActivity.mockRejectedValueOnce(new Error('offline'))
    await a.refresh()
    expect(a.summary.value.newOffers).toBe(2)
    a.reset()
    expect(a.summary.value).toEqual({ newOffers: 0, acceptedOffers: 0 })
  })
})
