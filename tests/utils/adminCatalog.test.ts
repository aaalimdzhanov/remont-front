import { describe, expect, it } from 'vitest'
import {
  ADMIN_PARAMETER_GROUPS,
  adminAuditChanges,
  adminAuditTitle,
  adminCatalogIssues,
  adminErrorText,
  adminModesForSource,
  adminParameterLabelKey,
  adminSlugify,
  adminUnitsForSource,
  formatAdminDecimal,
  isAdminPriceOrdered,
  parseAdminDecimal,
  parseAdminMoney,
  validateAdminEstimateWork,
  validateAdminMaterial,
  validateAdminNorm,
  validateAdminPrice,
  validateAdminWorkType,
} from '~/utils/adminCatalog'
import ru from '../../locales/ru.json'

describe('admin catalog rules (зеркало remon-back catalogadmin)', () => {
  it('units follow the measurement source; fixed is manual only', () => {
    expect(adminUnitsForSource('wall_net_area')).toEqual(['m2'])
    expect(adminUnitsForSource('door_count')).toEqual(['pcs'])
    expect(adminUnitsForSource('fixed')).toEqual(['m2', 'm', 'pcs'])
    expect(adminModesForSource('fixed')).toEqual(['manual'])
    expect(adminModesForSource('floor_area')).toEqual(['automatic', 'manual'])
  })

  it('slugify transliterates russian names into slug / code', () => {
    expect(adminSlugify('Покраска стен')).toBe('pokraska-sten')
    expect(adminSlugify('Краска для стен', '_')).toBe('kraska_dlya_sten')
    expect(adminSlugify('2 слоя грунта', '_')).toBe('sloya_grunta')
    expect(adminSlugify('  Шпаклёвка — финиш ')).toBe('shpaklevka-finish')
  })

  it('parses money as positive whole sums with spaces', () => {
    expect(parseAdminMoney('25 000')).toBe(25000)
    expect(parseAdminMoney('25 000')).toBe(25000)
    expect(parseAdminMoney('0')).toBeNull()
    expect(parseAdminMoney('12.5')).toBeNull()
    expect(parseAdminMoney('')).toBeNull()
  })

  it('parses decimals with comma or dot, max 4 places', () => {
    expect(parseAdminDecimal('0,25')).toBe(0.25)
    expect(parseAdminDecimal('1.1500')).toBe(1.15)
    expect(parseAdminDecimal('0.12345')).toBeNull()
    expect(parseAdminDecimal('-1')).toBeNull()
    expect(parseAdminDecimal('abc')).toBeNull()
    expect(formatAdminDecimal(0.25)).toBe('0,25')
    expect(formatAdminDecimal(30)).toBe('30')
  })

  it('validates work type unit vs source and fixed+automatic', () => {
    const base = { categoryId: 'c', name: 'Покраска', slug: 'wall-painting', unit: 'm2' as const, measurementSource: 'wall_net_area' as const, quantityMode: 'automatic' as const, sortOrder: '1' }
    expect(validateAdminWorkType(base)).toEqual({})
    expect(validateAdminWorkType({ ...base, unit: 'pcs' }).unit).toBe('admin.validation.unitSource')
    expect(validateAdminWorkType({ ...base, measurementSource: 'fixed' }).quantityMode).toBe('admin.validation.fixedManual')
    expect(validateAdminWorkType({ ...base, slug: 'Wall_Painting' }).slug).toBe('admin.validation.slug')
    expect(validateAdminWorkType({ ...base, categoryId: '', sortOrder: '-1' })).toMatchObject({ categoryId: 'admin.validation.required', sortOrder: 'admin.validation.sortOrder' })
  })

  it('validates material code, price, norm and estimate work', () => {
    expect(validateAdminMaterial({ code: '1paint', name: 'x', category: 'paint' }).code).toBe('admin.validation.code')
    expect(validateAdminMaterial({ code: 'wall_paint', name: 'x', category: ' ' }).category).toBe('admin.validation.required')
    expect(validateAdminPrice({ economy: '1', standard: '0', premium: 'x' })).toEqual({ standard: 'admin.validation.money', premium: 'admin.validation.money' })
    expect(isAdminPriceOrdered({ economy: 1, standard: 2, premium: 2 })).toBe(true)
    expect(isAdminPriceOrdered({ economy: 3, standard: 2, premium: 4 })).toBe(false)
    expect(validateAdminNorm({ workTypeId: 'w', materialId: 'm', consumption: '0', wasteFactor: '1,5' }))
      .toEqual({ consumption: 'admin.validation.positiveDecimal', wasteFactor: 'admin.validation.wasteFactor' })
    expect(validateAdminEstimateWork({ workTypeId: 'w', quantityPerM2: '' }, 'manual').quantityPerM2).toBe('admin.validation.positiveDecimal')
    expect(validateAdminEstimateWork({ workTypeId: 'w', quantityPerM2: '' }, 'automatic')).toEqual({})
  })

  it('every parameter key has a ru label', () => {
    const keys = (ru.admin.parameters.keys as Record<string, string>)
    for (const group of ADMIN_PARAMETER_GROUPS) {
      for (const key of group.keys) {
        const labelKey = adminParameterLabelKey(key).replace('admin.parameters.keys.', '')
        expect(keys[labelKey], key).toBeTruthy()
      }
    }
    expect(ADMIN_PARAMETER_GROUPS.flatMap(g => g.keys)).toHaveLength(15)
  })
})

describe('admin audit diff', () => {
  it('update shows only changed fields, ignores timestamps', () => {
    const before = { id: '1', name: 'A', economy_price: 100, updated_at: 't1' }
    const after = { id: '1', name: 'A', economy_price: 120, updated_at: 't2' }
    expect(adminAuditChanges(before, after)).toEqual([{ field: 'economy_price', before: 100, after: 120 }])
  })

  it('create / delete list all meaningful fields', () => {
    expect(adminAuditChanges(null, { id: '1', name: 'A', created_at: 't' })).toEqual([{ field: 'name', before: undefined, after: 'A' }])
    expect(adminAuditChanges({ id: '1', code: 'x' }, null)).toEqual([{ field: 'code', before: 'x', after: undefined }])
  })

  it('title prefers name / code / key, then resolves ids through the catalog', () => {
    const names = { workType: (id: string) => (id === 'w1' ? 'Покраска' : undefined), material: (id: string) => (id === 'm1' ? 'Краска' : undefined) }
    expect(adminAuditTitle({ entity: 'renovation_estimate_parameters', entityId: 'id', before: null, after: { key: 'range.economy.low' } })).toBe('range.economy.low')
    expect(adminAuditTitle({ entity: 'materials', entityId: 'id', before: { name: 'Пол' }, after: null })).toBe('Пол')
    expect(adminAuditTitle({ entity: 'work_prices', entityId: 'w1', before: null, after: { economy_price: 1 } }, names)).toBe('Покраска')
    expect(adminAuditTitle({ entity: 'material_prices', entityId: 'm9', before: null, after: {} }, names)).toBe('m9')
    expect(adminAuditTitle({ entity: 'work_materials', entityId: 'n1', before: { work_type_id: 'w1', material_id: 'm1' }, after: null }, names)).toBe('Краска → Покраска')
    expect(adminAuditTitle({ entity: 'renovation_estimate_works', entityId: 'e1', before: null, after: { work_type_id: 'w1', survey_work: 'walls' } }, names)).toBe('Покраска')
  })
})

describe('admin catalog issues', () => {
  it('finds unpriced work types / materials used by the estimate and empty survey works', () => {
    const issues = adminCatalogIssues({
      workTypes: [
        { id: 'w1', name: 'Покраска', isActive: true, price: null },
        { id: 'w2', name: 'Не в смете', isActive: true, price: null },
        { id: 'w3', name: 'С ценой', isActive: true, price: {} },
      ],
      materials: [
        { id: 'm1', name: 'Краска', isActive: true, price: null },
        { id: 'm2', name: 'Необязательный', isActive: true, price: null },
      ],
      norms: [
        { materialId: 'm1', workTypeId: 'w1', isRequired: true },
        { materialId: 'm2', workTypeId: 'w1', isRequired: false },
      ],
      estimateWorks: [{ surveyWork: 'walls', workTypeId: 'w1' }, { surveyWork: 'floor', workTypeId: 'w3' }],
    })
    expect(issues.workTypesWithoutPrice).toEqual([{ id: 'w1', name: 'Покраска' }])
    expect(issues.materialsWithoutPrice).toEqual([{ id: 'm1', name: 'Краска' }])
    expect(issues.surveyWorksWithoutTypes).toEqual(['ceiling', 'electricity', 'plumbing', 'doors', 'other'])
  })
})

describe('admin error text', () => {
  it('pricing_catalog_broken keeps the backend detail without the generic prefix', () => {
    const text = adminErrorText({ status: 409, code: 'pricing_catalog_broken', message: 'change would break the renovation pricing catalog: work type wall-painting has no price' })
    expect(text).toEqual({ key: 'admin.errors.catalogBroken', detail: 'work type wall-painting has no price' })
  })

  it('known conflicts map to a key, unknown codes fall back to the message', () => {
    expect(adminErrorText({ status: 409, code: 'material_already_exists', message: 'x' })).toEqual({ key: 'admin.errors.materialExists', detail: '' })
    expect(adminErrorText({ status: 0, code: 'network_error', message: 'Сеть' })).toEqual({ key: null, detail: 'Сеть' })
  })
})
