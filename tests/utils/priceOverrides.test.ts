import { describe, expect, it, vi } from 'vitest'
import type { RenovationBreakdown } from '~/api/types'
import {
  PRICE_OVERRIDES_MAX_COUNT,
  PRICE_OVERRIDES_STORAGE_KEY,
  appliedOverridesCount,
  breakdownGroups,
  emptyPriceOverrides,
  loadPriceOverrides,
  parseOverridePrice,
  priceOverridesRequest,
  sanitizePriceOverrides,
  savePriceOverrides,
  withPriceOverride,
} from '~/utils/priceOverrides'
import { buildQuickEstimateRequest } from '~/utils/quickEstimate'

const W1 = '11111111-1111-4111-8111-111111111111'
const M1 = '22222222-2222-4222-8222-222222222222'

describe('price overrides', () => {
  it('parses whole sums with spaces, within backend limits', () => {
    expect(parseOverridePrice('30 000')).toBe(30000)
    expect(parseOverridePrice('0')).toBeNull()
    expect(parseOverridePrice('12.5')).toBeNull()
    expect(parseOverridePrice('10000000001')).toBeNull()
  })

  it('setting the catalog price or null removes the override', () => {
    let o = withPriceOverride(emptyPriceOverrides(), 'labor', W1, 30000, 25000)
    expect(o.labor).toEqual({ [W1]: 30000 })
    o = withPriceOverride(o, 'labor', W1, 25000, 25000)
    expect(o.labor).toEqual({})
    o = withPriceOverride(o, 'materials', M1, 9, 10)
    expect(withPriceOverride(o, 'materials', M1, null, 10).materials).toEqual({})
  })

  it('does not add beyond the backend limit, but updates existing', () => {
    const full = emptyPriceOverrides()
    for (let i = 0; i < PRICE_OVERRIDES_MAX_COUNT; i++) full.labor[`id${i}`] = 1
    expect(withPriceOverride(full, 'materials', M1, 5, 10)).toBe(full)
    expect(withPriceOverride(full, 'labor', 'id0', 7, 10).labor.id0).toBe(7)
  })

  it('request part omits empty sides and is undefined when nothing is set', () => {
    expect(priceOverridesRequest(emptyPriceOverrides())).toBeUndefined()
    expect(priceOverridesRequest({ labor: { [W1]: 1 }, materials: {} })).toEqual({ labor: { [W1]: 1 } })
  })

  it('quick estimate request carries price_overrides only when set', () => {
    const base = { propertyType: 'apartment' as const, area: 50, condition: 'secondary' as const, finishLevel: 'standard' as const, works: ['walls' as const] }
    expect(buildQuickEstimateRequest(base)).not.toHaveProperty('price_overrides')
    expect(buildQuickEstimateRequest({ ...base, priceOverrides: emptyPriceOverrides() })).not.toHaveProperty('price_overrides')
    expect(buildQuickEstimateRequest({ ...base, priceOverrides: { labor: {}, materials: { [M1]: 120000 } } })?.price_overrides).toEqual({ materials: { [M1]: 120000 } })
  })

  it('storage: sanitizes, survives junk and failing storage', () => {
    expect(sanitizePriceOverrides({ labor: { [W1]: 5, 'not-a-uuid': 5, [M1]: -1 }, materials: { [M1]: 1.5 } })).toEqual({ labor: { [W1]: 5 }, materials: {} })
    expect(loadPriceOverrides({ getItem: () => '{broken' })).toEqual(emptyPriceOverrides())
    expect(loadPriceOverrides({ getItem: () => { throw new Error('denied') } })).toEqual(emptyPriceOverrides())
    const storage = { setItem: vi.fn(), removeItem: vi.fn() }
    savePriceOverrides(storage, { labor: { [W1]: 5 }, materials: {} })
    expect(storage.setItem).toHaveBeenCalledWith(PRICE_OVERRIDES_STORAGE_KEY, JSON.stringify({ labor: { [W1]: 5 }, materials: {} }))
    savePriceOverrides(storage, emptyPriceOverrides())
    expect(storage.removeItem).toHaveBeenCalledWith(PRICE_OVERRIDES_STORAGE_KEY)
    expect(() => savePriceOverrides({ setItem: () => { throw new Error('quota') }, removeItem: vi.fn() }, { labor: { [W1]: 1 }, materials: {} })).not.toThrow()
  })
})

describe('breakdown view', () => {
  const line = (surveyWork: 'walls' | 'floor', id: string, overridden = false) => ({
    surveyWork, workTypeId: id, name: id, quantity: 1, unit: 'm2', unitPrice: 1, catalogUnitPrice: 1, priceOverridden: overridden, multiplier: 1, total: 1,
  })
  const b: RenovationBreakdown = {
    laborMultiplier: 1, spread: { low: 0.1, high: 0.15 }, laborTotal: 3, materialsTotal: 1, total: 4,
    groups: [{ surveyWork: 'walls', laborTotal: 2, materialsTotal: 1, total: 3 }, { surveyWork: 'floor', laborTotal: 1, materialsTotal: 0, total: 1 }],
    labor: [line('walls', 'a'), line('floor', 'b', true), line('walls', 'c')],
    materials: [{ materialId: 'm', name: 'm', quantity: 1, unit: 'l', unitPrice: 1, catalogUnitPrice: 2, priceOverridden: true, total: 1, surveyWorks: ['walls'] }],
    ignoredOverrides: { labor: [], materials: [] },
  }

  it('groups keep backend order and get their own labor lines', () => {
    expect(breakdownGroups(b).map(g => [g.surveyWork, g.labor.map(l => l.workTypeId)])).toEqual([['walls', ['a', 'c']], ['floor', ['b']]])
  })

  it('counts overrides applied in this estimate', () => {
    expect(appliedOverridesCount(b)).toBe(2)
  })
})
