import { describe, expect, it } from 'vitest'
import {
  QUICK_REPAIR_TYPES,
  QUICK_ROOM_COUNTS,
  QUICK_WORK_TYPES,
  REPAIR_PRESETS,
  buildQuickEstimateRequest,
  isCustomizedPreset,
  presetFor,
  typicalArea,
} from '~/utils/quickEstimate'

describe('typicalArea', () => {
  it('2-room apartment starts at 60 m² (the "~60 м²" default the user sees)', () => {
    expect(typicalArea('apartment', 2)).toBe(60)
  })

  it('grows with rooms and a house is larger than an apartment with the same rooms', () => {
    for (const pt of ['apartment', 'house'] as const) {
      const areas = QUICK_ROOM_COUNTS.map(n => typicalArea(pt, n))
      expect([...areas].sort((a, b) => a - b)).toEqual(areas)
    }
    for (const n of QUICK_ROOM_COUNTS) expect(typicalArea('house', n)).toBeGreaterThan(typicalArea('apartment', n))
  })
})

describe('REPAIR_PRESETS', () => {
  it('every preset only uses works the UI can show (never "other")', () => {
    for (const type of QUICK_REPAIR_TYPES) {
      expect(REPAIR_PRESETS[type].works.length).toBeGreaterThan(0)
      for (const w of REPAIR_PRESETS[type].works) expect(QUICK_WORK_TYPES).toContain(w)
    }
    expect(QUICK_WORK_TYPES).not.toContain('other')
  })

  it('cosmetic does not touch utilities; major/newbuild include electricity and plumbing', () => {
    expect(REPAIR_PRESETS.cosmetic.works).not.toContain('electricity')
    expect(REPAIR_PRESETS.cosmetic.works).not.toContain('plumbing')
    expect(REPAIR_PRESETS.major.works).toEqual(expect.arrayContaining(['electricity', 'plumbing']))
    expect(REPAIR_PRESETS.newbuild.condition).toBe('shell')
    expect(REPAIR_PRESETS.major.condition).toBe('major_repair')
  })

  it('presetFor returns a copy — mutating it never changes the preset table', () => {
    const p = presetFor('cosmetic')
    p.works.push('doors')
    expect(REPAIR_PRESETS.cosmetic.works).not.toContain('doors')
  })
})

describe('isCustomizedPreset', () => {
  it('false for the preset itself, regardless of works order', () => {
    expect(isCustomizedPreset('cosmetic', 'secondary', ['floor', 'ceiling', 'walls'])).toBe(false)
  })

  it('true when condition or works differ', () => {
    expect(isCustomizedPreset('cosmetic', 'shell', ['walls', 'floor', 'ceiling'])).toBe(true)
    expect(isCustomizedPreset('cosmetic', 'secondary', ['walls', 'floor'])).toBe(true)
    expect(isCustomizedPreset('cosmetic', 'secondary', ['walls', 'floor', 'ceiling', 'doors'])).toBe(true)
  })
})

describe('buildQuickEstimateRequest', () => {
  const base = { propertyType: 'apartment' as const, area: 60, condition: 'secondary' as const, finishLevel: 'standard' as const, works: ['walls', 'floor', 'ceiling'] as const }

  it('maps to the exact 5-field backend contract', () => {
    expect(buildQuickEstimateRequest(base)).toEqual({
      property_type: 'apartment',
      area: 60,
      condition: 'secondary',
      finish_level: 'standard',
      works: ['walls', 'floor', 'ceiling'],
    })
  })

  it('adds building only when a plan is given', () => {
    const building = { project: {} } as never
    expect(buildQuickEstimateRequest({ ...base, building })).toMatchObject({ area: 60, building })
    expect(buildQuickEstimateRequest({ ...base, building: null })).not.toHaveProperty('building')
  })

  it('normalizes works order so the same set yields the same request', () => {
    const a = buildQuickEstimateRequest({ ...base, works: ['ceiling', 'walls', 'floor'] })
    expect(a?.works).toEqual(['walls', 'floor', 'ceiling'])
  })

  it('null when area is invalid or no works are selected', () => {
    expect(buildQuickEstimateRequest({ ...base, area: null })).toBeNull()
    expect(buildQuickEstimateRequest({ ...base, area: 0 })).toBeNull()
    expect(buildQuickEstimateRequest({ ...base, area: 1001 })).toBeNull()
    expect(buildQuickEstimateRequest({ ...base, works: [] })).toBeNull()
  })
})
