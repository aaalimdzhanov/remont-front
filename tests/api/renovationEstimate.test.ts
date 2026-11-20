import { beforeEach, describe, expect, it, vi } from 'vitest'

const apiFetchMock = vi.fn()
vi.mock('~/api/client', () => ({
  apiFetch: (...args: unknown[]) => apiFetchMock(...args),
}))

const { estimateRenovationCost } = await import('~/api/renovationEstimate')

beforeEach(() => {
  apiFetchMock.mockReset()
})

describe('estimateRenovationCost', () => {
  it('POSTs the exact backend contract (5 fields, snake_case) to /api/v1/renovation-estimates without auth', async () => {
    apiFetchMock.mockResolvedValueOnce({
      min_amount: 67_000_000,
      max_amount: 86_000_000,
      currency: 'UZS',
      min_amount_per_m2: 1_030_769,
      max_amount_per_m2: 1_323_076,
      labor: { min_amount: 34_000_000, max_amount: 44_000_000 },
      materials: { min_amount: 33_000_000, max_amount: 42_000_000 },
      estimate_version: 2,
    })

    const result = await estimateRenovationCost({
      property_type: 'apartment',
      area: 65,
      condition: 'secondary',
      finish_level: 'standard',
      works: ['walls', 'floor', 'ceiling', 'electricity', 'plumbing'],
    })

    expect(apiFetchMock).toHaveBeenCalledWith('/api/v1/renovation-estimates', {
      method: 'POST',
      body: {
        property_type: 'apartment',
        area: 65,
        condition: 'secondary',
        finish_level: 'standard',
        works: ['walls', 'floor', 'ceiling', 'electricity', 'plumbing'],
      },
      signal: undefined,
      auth: false,
    })

    // v2 — задание (копия реального ответа backend TEST/MVP-тарифов).
    expect(result).toEqual({
      minAmount: 67_000_000,
      maxAmount: 86_000_000,
      currency: 'UZS',
      minAmountPerM2: 1_030_769,
      maxAmountPerM2: 1_323_076,
      labor: { minAmount: 34_000_000, maxAmount: 44_000_000 },
      materials: { minAmount: 33_000_000, maxAmount: 42_000_000 },
      estimateVersion: 2,
      basis: null,
      breakdown: null,
    })
  })

  it('sends the plan as building and maps basis from the response', async () => {
    apiFetchMock.mockResolvedValueOnce({
      min_amount: 1, max_amount: 2, currency: 'UZS', min_amount_per_m2: 1, max_amount_per_m2: 2,
      labor: { min_amount: 1, max_amount: 1 }, materials: { min_amount: 1, max_amount: 1 }, estimate_version: 2,
      basis: { source: 'plan', floor_area: 35, wall_net_area: 94.65, door_count: 1, window_count: 3, doors_estimated: false, windows_estimated: true },
    })
    const building = { project: { name: 'x' } } as never

    const result = await estimateRenovationCost({
      property_type: 'apartment', area: 35, condition: 'secondary', finish_level: 'standard', works: ['walls'], building,
    })

    expect(apiFetchMock.mock.calls[0]![1].body.building).toBe(building)
    expect(result.basis).toEqual({
      source: 'plan', floorArea: 35, wallNetArea: 94.65, doorCount: 1, windowCount: 3, doorsEstimated: false, windowsEstimated: true,
    })
  })

  it('passes decimal area through unchanged (backend accepts float, e.g. 65.5 m²)', async () => {
    apiFetchMock.mockResolvedValueOnce({
      min_amount: 1, max_amount: 2, currency: 'UZS', min_amount_per_m2: 1, max_amount_per_m2: 2,
      labor: { min_amount: 1, max_amount: 1 }, materials: { min_amount: 1, max_amount: 1 }, estimate_version: 2,
    })

    await estimateRenovationCost({
      property_type: 'house', area: 65.5, condition: 'shell', finish_level: 'economy', works: ['walls'],
    })

    expect(apiFetchMock).toHaveBeenCalledWith('/api/v1/renovation-estimates', expect.objectContaining({
      body: expect.objectContaining({ area: 65.5 }),
    }))
  })

  it('propagates backend errors unchanged (apiFetch/toApiError already normalizes them, see client.test.ts)', async () => {
    const apiError = { status: 503, code: 'renovation_pricing_unavailable', message: 'Сейчас не удалось рассчитать стоимость. Попробуйте немного позже.' }
    apiFetchMock.mockRejectedValueOnce(apiError)

    await expect(estimateRenovationCost({
      property_type: 'apartment', area: 65, condition: 'secondary', finish_level: 'standard', works: ['walls'],
    })).rejects.toEqual(apiError)
  })

  it('maps breakdown (lines, groups, ignored overrides) to camelCase', async () => {
    apiFetchMock.mockResolvedValueOnce({
      min_amount: 1, max_amount: 2, currency: 'UZS', min_amount_per_m2: 1, max_amount_per_m2: 1,
      labor: { min_amount: 1, max_amount: 1 }, materials: { min_amount: 0, max_amount: 1 }, estimate_version: 2,
      breakdown: {
        finish_level: 'standard', labor_multiplier: 1.1, spread: { low: 0.1, high: 0.15 },
        labor_total: 100, materials_total: 50, total: 150,
        groups: [{ survey_work: 'walls', labor_total: 100, materials_total: 50, total: 150 }],
        labor: [{ survey_work: 'walls', work_type_id: 'w1', work_type_slug: 's', work_type_name: 'Покраска', quantity: 94.65, unit: 'm2', unit_price: 30000, catalog_unit_price: 25000, price_overridden: true, multiplier: 1, total: 100 }],
        materials: [{ material_id: 'm1', code: 'c', name: 'Краска', unit: 'l', quantity: 2, unit_price: 25, catalog_unit_price: 25, price_overridden: false, total: 50, survey_works: ['walls'] }],
        ignored_overrides: { labor: ['x'], materials: [] },
      },
    })
    const result = await estimateRenovationCost({ property_type: 'apartment', area: 50, condition: 'secondary', finish_level: 'standard', works: ['walls'] })
    expect(result.breakdown).toMatchObject({
      laborMultiplier: 1.1,
      total: 150,
      groups: [{ surveyWork: 'walls', total: 150 }],
      labor: [{ workTypeId: 'w1', name: 'Покраска', unitPrice: 30000, catalogUnitPrice: 25000, priceOverridden: true }],
      materials: [{ materialId: 'm1', surveyWorks: ['walls'] }],
      ignoredOverrides: { labor: ['x'], materials: [] },
    })
  })
})
