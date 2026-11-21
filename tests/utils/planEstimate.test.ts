import { describe, expect, it } from 'vitest'
import { DEFAULT_PLAN_ESTIMATE_OPTIONS, parsePlanEstimateQuery, planEstimateArea, planEstimateBasisText, planEstimateQuery } from '~/utils/planEstimate'

describe('parsePlanEstimateQuery', () => {
  it('reads type/repair/finish from the calculator link', () => {
    expect(parsePlanEstimateQuery({ type: 'house', repair: 'major', finish: 'premium' }))
      .toEqual({ propertyType: 'house', repairType: 'major', finishLevel: 'premium' })
  })
  it('falls back to defaults on missing or junk values (never throws)', () => {
    expect(parsePlanEstimateQuery({})).toEqual(DEFAULT_PLAN_ESTIMATE_OPTIONS)
    expect(parsePlanEstimateQuery({ type: 'castle', repair: 42, finish: ['premium', 'x'] }))
      .toEqual({ ...DEFAULT_PLAN_ESTIMATE_OPTIONS, finishLevel: 'premium' })
  })
  it('round-trips with planEstimateQuery', () => {
    const options = { propertyType: 'house', repairType: 'newbuild', finishLevel: 'economy' } as const
    expect(parsePlanEstimateQuery(planEstimateQuery(options))).toEqual(options)
  })
})

describe('condition/works from the calculator', () => {
  const base = { propertyType: 'apartment', repairType: 'cosmetic', finishLevel: 'standard' } as const

  it('leaves them out of the link when they match the repair preset', () => {
    const query = planEstimateQuery({ ...base, condition: 'secondary', works: ['floor', 'walls', 'ceiling'] })
    expect(query).toEqual({ type: 'apartment', repair: 'cosmetic', finish: 'standard' })
  })

  it('round-trips customized values (works in canonical order)', () => {
    const query = planEstimateQuery({ ...base, condition: 'shell', works: ['plumbing', 'walls'] })
    expect(query).toMatchObject({ cond: 'shell', works: 'walls,plumbing' })
    expect(parsePlanEstimateQuery(query)).toEqual({ ...base, condition: 'shell', works: ['walls', 'plumbing'] })
  })

  it('drops junk and an empty works list instead of failing', () => {
    expect(parsePlanEstimateQuery({ cond: 'ruins', works: 'pool,,' })).toEqual(DEFAULT_PLAN_ESTIMATE_OPTIONS)
    expect(parsePlanEstimateQuery({ works: 'doors,pool' })).toEqual({ ...DEFAULT_PLAN_ESTIMATE_OPTIONS, works: ['doors'] })
    expect(planEstimateQuery({ ...base, condition: 'shell', works: [] })).not.toHaveProperty('cond')
  })
})

describe('planEstimateArea', () => {
  it('rounds to 0.1 m² and rejects empty/out-of-range plans', () => {
    expect(planEstimateArea(55.549)).toBe(55.5)
    expect(planEstimateArea(0)).toBeNull()
    expect(planEstimateArea(0.5)).toBeNull()
    expect(planEstimateArea(1000.04)).toBe(1000)
    expect(planEstimateArea(1200)).toBeNull()
  })
})

describe('planEstimateBasisText', () => {
  const plan = { source: 'plan', floorArea: 66.25, wallNetArea: 140.37, doorCount: 4, windowCount: 5, doorsEstimated: false, windowsEstimated: false } as const

  it('falls back to the room-area text without a plan basis', () => {
    expect(planEstimateBasisText(null, 60.5)).toEqual({ key: 'builder.planEstimate.basis', params: { area: '60,5' }, estimatedKey: null })
    expect(planEstimateBasisText({ ...plan, source: 'area' }, 60).key).toBe('builder.planEstimate.basis')
  })

  it('shows the plan measurements', () => {
    expect(planEstimateBasisText(plan, 66)).toEqual({
      key: 'builder.planEstimate.basisPlan',
      params: { floor: '66,3', walls: '140,4', doors: 4, windows: 5 },
      estimatedKey: null,
    })
  })

  it.each([
    [true, false, 'builder.planEstimate.basisEstimatedDoors'],
    [false, true, 'builder.planEstimate.basisEstimatedWindows'],
    [true, true, 'builder.planEstimate.basisEstimatedBoth'],
  ])('doors estimated %s, windows estimated %s → %s', (doors, windows, key) => {
    expect(planEstimateBasisText({ ...plan, doorsEstimated: doors, windowsEstimated: windows }, 66).estimatedKey).toBe(key)
  })
})
