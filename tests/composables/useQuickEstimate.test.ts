import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { resetShimState } from '../setup'

const estimateMock = vi.fn()
vi.mock('~/api/renovationEstimate', () => ({
  estimateRenovationCost: (...args: unknown[]) => estimateMock(...args),
}))

const { useQuickEstimate } = await import('~/composables/useQuickEstimate')

const DEBOUNCE = 300

function result(min: number) {
  return {
    minAmount: min,
    maxAmount: min + 10_000_000,
    currency: 'UZS',
    minAmountPerM2: 1_000_000,
    maxAmountPerM2: 1_200_000,
    labor: { minAmount: 1, maxAmount: 2 },
    materials: { minAmount: 1, maxAmount: 2 },
    estimateVersion: 2,
  }
}

// Изменение → watch (nextTick) → debounce-таймер → запрос → ответ.
async function settle() {
  await nextTick()
  await vi.advanceTimersByTimeAsync(DEBOUNCE)
  await Promise.resolve()
}

beforeEach(() => {
  // Свои цены — общий useState: не должны протекать между тестами.
  resetShimState()
  vi.useFakeTimers()
  estimateMock.mockReset()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('useQuickEstimate — defaults give a price without any input', () => {
  it('starts as a 2-room apartment, 60 m², cosmetic, standard', () => {
    const q = useQuickEstimate({ debounceMs: DEBOUNCE })
    expect(q.request.value).toEqual({
      property_type: 'apartment',
      area: 60,
      condition: 'secondary',
      finish_level: 'standard',
      works: ['walls', 'floor', 'ceiling'],
    })
    expect(q.isCustomized.value).toBe(false)
  })

  it('recalculateNow() fetches immediately (used on mount)', async () => {
    estimateMock.mockResolvedValueOnce(result(48_000_000))
    const q = useQuickEstimate({ debounceMs: DEBOUNCE })
    await q.recalculateNow()
    expect(estimateMock).toHaveBeenCalledTimes(1)
    expect(q.result.value?.minAmount).toBe(48_000_000)
    expect(q.loading.value).toBe(false)
  })
})

describe('useQuickEstimate — area follows rooms until edited by hand', () => {
  it('rooms / property type update the area', () => {
    const q = useQuickEstimate({ debounceMs: DEBOUNCE })
    q.setRooms(3)
    expect(q.area.value).toBe(80)
    q.setPropertyType('house')
    expect(q.area.value).toBe(120)
  })

  it('after a manual area, the property type keeps it, but choosing rooms sets the typical area again', () => {
    const q = useQuickEstimate({ debounceMs: DEBOUNCE })
    q.setArea(72)
    q.setPropertyType('house')
    expect(q.area.value).toBe(72)
    q.setRooms(1)
    expect(q.area.value).toBe(60)
    expect(q.areaEdited.value).toBe(false)
  })
})

describe('useQuickEstimate — repair type and advanced overrides', () => {
  it('switching repair type resets condition and works to the preset', () => {
    const q = useQuickEstimate({ debounceMs: DEBOUNCE })
    q.toggleWork('floor')
    expect(q.isCustomized.value).toBe(true)
    q.setRepairType('major')
    expect(q.condition.value).toBe('major_repair')
    expect(q.works.value).toEqual(['walls', 'floor', 'ceiling', 'electricity', 'plumbing', 'doors'])
    expect(q.isCustomized.value).toBe(false)
  })

  it('toggleWork adds and removes', () => {
    const q = useQuickEstimate({ debounceMs: DEBOUNCE })
    q.toggleWork('doors')
    expect(q.works.value).toContain('doors')
    q.toggleWork('doors')
    expect(q.works.value).not.toContain('doors')
  })
})

describe('useQuickEstimate — auto recalculation', () => {
  it('debounces: several quick changes produce a single request with the final values', async () => {
    estimateMock.mockResolvedValue(result(50_000_000))
    const q = useQuickEstimate({ debounceMs: DEBOUNCE })
    q.setArea(6)
    await nextTick()
    q.setArea(65)
    await nextTick()
    expect(q.loading.value).toBe(true)
    expect(estimateMock).not.toHaveBeenCalled()

    await settle()

    expect(estimateMock).toHaveBeenCalledTimes(1)
    expect(estimateMock.mock.calls[0]![0]).toMatchObject({ area: 65 })
    expect(q.result.value?.minAmount).toBe(50_000_000)
    expect(q.loading.value).toBe(false)
  })

  it('a change that does not alter the request does not hit the backend', async () => {
    const q = useQuickEstimate({ debounceMs: DEBOUNCE })
    q.setArea(70)
    await settle()
    estimateMock.mockClear()
    q.setRepairType('cosmetic') // тот же вид ремонта → запрос не изменился
    await settle()
    expect(estimateMock).not.toHaveBeenCalled()
  })

  it('a stale response never overwrites a newer one', async () => {
    let resolveFirst!: (v: unknown) => void
    estimateMock
      .mockImplementationOnce(() => new Promise((r) => { resolveFirst = r }))
      .mockResolvedValueOnce(result(90_000_000))
    const q = useQuickEstimate({ debounceMs: DEBOUNCE })

    void q.recalculateNow() // первый запрос "висит"
    q.setRepairType('major')
    await settle() // второй запрос завершился
    resolveFirst(result(10_000_000)) // первый вернулся позже
    await Promise.resolve()

    expect(q.result.value?.minAmount).toBe(90_000_000)
  })

  it('invalid form clears the price instead of showing one for other parameters', async () => {
    estimateMock.mockResolvedValueOnce(result(48_000_000))
    const q = useQuickEstimate({ debounceMs: DEBOUNCE })
    await q.recalculateNow()
    q.setArea(null)
    await settle()
    expect(q.result.value).toBeNull()
    expect(q.loading.value).toBe(false)
    expect(estimateMock).toHaveBeenCalledTimes(1)
  })

  it('surfaces the already-localized ApiError message', async () => {
    estimateMock.mockRejectedValueOnce({ status: 503, code: 'renovation_pricing_unavailable', message: 'Сейчас не удалось рассчитать стоимость.' })
    const q = useQuickEstimate({ debounceMs: DEBOUNCE })
    await q.recalculateNow()
    expect(q.error.value).toBe('Сейчас не удалось рассчитать стоимость.')
    expect(q.result.value).toBeNull()
    expect(q.loading.value).toBe(false)
  })

  it('dispose() cancels a pending debounced request', async () => {
    const q = useQuickEstimate({ debounceMs: DEBOUNCE })
    q.setArea(80)
    await nextTick()
    q.dispose()
    await vi.advanceTimersByTimeAsync(DEBOUNCE * 2)
    expect(estimateMock).not.toHaveBeenCalled()
  })
})

describe('useQuickEstimate — own prices', () => {
  it('an own unit price goes into the request and triggers a recalculation', async () => {
    estimateMock.mockResolvedValue(result(30_000_000))
    const q = useQuickEstimate({ debounceMs: DEBOUNCE })
    await q.recalculateNow()
    expect(estimateMock).toHaveBeenCalledTimes(1)
    expect(q.request.value).not.toHaveProperty('price_overrides')

    const id = '11111111-1111-4111-8111-111111111111'
    q.priceOverrides.setPrice('labor', id, 30000, 25000)
    await settle()
    expect(estimateMock).toHaveBeenCalledTimes(2)
    expect(estimateMock.mock.calls[1]![0].price_overrides).toEqual({ labor: { [id]: 30000 } })

    q.priceOverrides.resetAll()
    await settle()
    expect(estimateMock.mock.calls[2]![0]).not.toHaveProperty('price_overrides')
  })
})
