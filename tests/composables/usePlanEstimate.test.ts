import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'

const estimateMock = vi.fn()
vi.mock('~/api/renovationEstimate', () => ({
  estimateRenovationCost: (...args: unknown[]) => estimateMock(...args),
}))

const { usePlanEstimate } = await import('~/composables/usePlanEstimate')

const DEBOUNCE = 50
const okResult = {
  minAmount: 40_000_000,
  maxAmount: 50_000_000,
  currency: 'UZS',
  minAmountPerM2: 700_000,
  maxAmountPerM2: 900_000,
  labor: { minAmount: 1, maxAmount: 2 },
  materials: { minAmount: 1, maxAmount: 2 },
  estimateVersion: 2,
}

async function settle() {
  await nextTick()
  await vi.advanceTimersByTimeAsync(DEBOUNCE)
  await Promise.resolve()
}

beforeEach(() => {
  vi.useFakeTimers()
  estimateMock.mockReset()
  estimateMock.mockResolvedValue(okResult)
})
afterEach(() => vi.useRealTimers())

const initial = { propertyType: 'house', repairType: 'major', finishLevel: 'premium' } as const

describe('usePlanEstimate', () => {
  it('uses the plan floor area (not a typical area) and the initial options', () => {
    const floor = ref(55.55)
    const e = usePlanEstimate({ floorArea: () => floor.value, initial, debounceMs: DEBOUNCE })
    expect(e.request.value).toMatchObject({
      property_type: 'house',
      area: 55.6,
      condition: 'major_repair',
      finish_level: 'premium',
    })
    expect(e.request.value!.works).toHaveLength(6)
  })

  it('keeps condition/works customized in the calculator (applied after the repair preset)', () => {
    const e = usePlanEstimate({ floorArea: () => 60, initial: { ...initial, condition: 'shell', works: ['walls', 'plumbing'] }, debounceMs: DEBOUNCE })
    expect(e.request.value).toMatchObject({ condition: 'shell', works: ['walls', 'plumbing'] })
    expect(e.isCustomized.value).toBe(true)
  })

  it('follows plan edits and re-requests the price', async () => {
    const floor = ref(40)
    const e = usePlanEstimate({ floorArea: () => floor.value, initial, debounceMs: DEBOUNCE })
    await e.recalculateNow()
    expect(estimateMock).toHaveBeenCalledTimes(1)
    floor.value = 52.5
    await settle()
    expect(estimateMock).toHaveBeenCalledTimes(2)
    expect(estimateMock.mock.calls[1]![0]).toMatchObject({ area: 52.5 })
    expect(e.result.value).toEqual(okResult)
  })

  it('empty plan → no request, no stale price', async () => {
    const floor = ref(40)
    const e = usePlanEstimate({ floorArea: () => floor.value, initial, debounceMs: DEBOUNCE })
    await e.recalculateNow()
    expect(e.result.value).not.toBeNull()
    floor.value = 0
    await settle()
    expect(e.request.value).toBeNull()
    expect(e.result.value).toBeNull()
    expect(e.planArea.value).toBeNull()
    expect(e.areaOutOfRange.value).toBe(false)
  })

  it('a non-empty plan outside 1–1000 m² is reported as out of range', () => {
    const e = usePlanEstimate({ floorArea: () => 0.5, initial, debounceMs: DEBOUNCE })
    expect(e.areaOutOfRange.value).toBe(true)
    expect(e.request.value).toBeNull()
  })

  it('switching repair type / finish keeps the plan area', async () => {
    const e = usePlanEstimate({ floorArea: () => 60, initial, debounceMs: DEBOUNCE })
    e.setRepairType('cosmetic')
    e.finishLevel.value = 'economy'
    e.setPropertyType('apartment')
    expect(e.request.value).toMatchObject({ area: 60, condition: 'secondary', finish_level: 'economy', property_type: 'apartment' })
  })

  it('sends the plan as building and keeps area for the client-side range check', async () => {
    const doc = ref({ project: { name: 'a' } } as never)
    const e = usePlanEstimate({ floorArea: () => 40, building: () => doc.value, initial, debounceMs: DEBOUNCE })
    await e.recalculateNow()
    expect(estimateMock.mock.calls[0]![0]).toMatchObject({ area: 40, building: doc.value })
    // Правка плана, не меняющая площадь (например, дверь), — тоже пересчёт.
    doc.value = { project: { name: 'b' } } as never
    await settle()
    expect(estimateMock).toHaveBeenCalledTimes(2)
  })

  it('retries by area when the backend rejects the plan', async () => {
    estimateMock
      .mockRejectedValueOnce({ status: 400, code: 'invalid_building', message: 'bad' })
      .mockResolvedValueOnce(okResult)
    const e = usePlanEstimate({ floorArea: () => 40, building: () => ({ project: {} }) as never, initial, debounceMs: DEBOUNCE })
    await e.recalculateNow()
    expect(estimateMock).toHaveBeenCalledTimes(2)
    expect(estimateMock.mock.calls[1]![0]).not.toHaveProperty('building')
    expect(estimateMock.mock.calls[1]![0]).toMatchObject({ area: 40 })
    expect(e.result.value).toEqual(okResult)
    expect(e.error.value).toBeNull()
  })

  it('does not retry other errors', async () => {
    estimateMock.mockRejectedValueOnce({ status: 503, code: 'renovation_pricing_unavailable', message: 'later' })
    const e = usePlanEstimate({ floorArea: () => 40, building: () => ({ project: {} }) as never, initial, debounceMs: DEBOUNCE })
    await e.recalculateNow()
    expect(estimateMock).toHaveBeenCalledTimes(1)
    expect(e.error.value).toBe('later')
  })
})
