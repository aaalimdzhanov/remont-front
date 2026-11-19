import { beforeEach, describe, expect, it, vi } from 'vitest'

const apiFetchMock = vi.fn()
vi.mock('~/api/client', () => ({
  apiFetch: (...args: unknown[]) => apiFetchMock(...args),
}))

const api = await import('~/api/admin')

beforeEach(() => {
  apiFetchMock.mockReset()
})

const workTypeDto = {
  id: 'w1',
  category_id: 'c1',
  name: 'Покраска стен',
  slug: 'wall-painting',
  unit: 'm2',
  measurement_source: 'wall_net_area',
  quantity_mode: 'automatic',
  sort_order: 1,
  is_active: true,
  price: { economy_price: 20000, standard_price: 25000, premium_price: 35000, currency: 'UZS' },
  created_at: 'c',
  updated_at: 'u',
}

describe('admin api (см. remon-back admin_catalog_handler.go)', () => {
  it('lists work types and maps price (null stays null)', async () => {
    apiFetchMock.mockResolvedValueOnce([workTypeDto, { ...workTypeDto, id: 'w2', price: null }])
    const items = await api.listAdminWorkTypes()
    expect(apiFetchMock).toHaveBeenCalledWith('/api/v1/admin/work-types')
    expect(items[0]).toMatchObject({ id: 'w1', categoryId: 'c1', measurementSource: 'wall_net_area', price: { economy: 20000, standard: 25000, premium: 35000 } })
    expect(items[1]!.price).toBeNull()
  })

  it('creates a work type with snake_case body', async () => {
    apiFetchMock.mockResolvedValueOnce(workTypeDto)
    await api.createAdminWorkType({ categoryId: 'c1', name: 'Покраска стен', slug: 'wall-painting', unit: 'm2', measurementSource: 'wall_net_area', quantityMode: 'automatic', sortOrder: 1, isActive: true })
    expect(apiFetchMock).toHaveBeenCalledWith('/api/v1/admin/work-types', {
      method: 'POST',
      body: { category_id: 'c1', name: 'Покраска стен', slug: 'wall-painting', unit: 'm2', measurement_source: 'wall_net_area', quantity_mode: 'automatic', sort_order: 1, is_active: true },
    })
  })

  it('puts a work type price', async () => {
    apiFetchMock.mockResolvedValueOnce(workTypeDto)
    await api.putAdminWorkTypePrice('w1', { economy: 1, standard: 2, premium: 3 })
    expect(apiFetchMock).toHaveBeenCalledWith('/api/v1/admin/work-types/w1/price', {
      method: 'PUT',
      body: { economy_price: 1, standard_price: 2, premium_price: 3 },
    })
  })

  it('material, norm, estimate work bodies', async () => {
    apiFetchMock.mockResolvedValue({})
    await api.updateAdminMaterial('m1', { code: 'wall_paint', name: 'Краска', category: 'paint', unit: 'l', description: null, isActive: false })
    expect(apiFetchMock).toHaveBeenLastCalledWith('/api/v1/admin/materials/m1', {
      method: 'PUT',
      body: { code: 'wall_paint', name: 'Краска', category: 'paint', unit: 'l', description: null, is_active: false },
    })
    await api.createAdminNorm({ workTypeId: 'w1', materialId: 'm1', consumption: 0.2, wasteFactor: 0.1, isRequired: true })
    expect(apiFetchMock).toHaveBeenLastCalledWith('/api/v1/admin/work-materials', {
      method: 'POST',
      body: { work_type_id: 'w1', material_id: 'm1', consumption: 0.2, waste_factor: 0.1, is_required: true },
    })
    await api.createAdminEstimateWork({ surveyWork: 'walls', workTypeId: 'w1', quantityPerM2: null, requiresMaterials: true })
    expect(apiFetchMock).toHaveBeenLastCalledWith('/api/v1/admin/estimate-works', {
      method: 'POST',
      body: { survey_work: 'walls', work_type_id: 'w1', quantity_per_m2: null, requires_materials: true },
    })
  })

  it('deletes norms and estimate works', async () => {
    apiFetchMock.mockResolvedValue(undefined)
    await api.deleteAdminNorm('n1')
    expect(apiFetchMock).toHaveBeenLastCalledWith('/api/v1/admin/work-materials/n1', { method: 'DELETE' })
    await api.deleteAdminEstimateWork('e1')
    expect(apiFetchMock).toHaveBeenLastCalledWith('/api/v1/admin/estimate-works/e1', { method: 'DELETE' })
  })

  it('updates a parameter by key', async () => {
    apiFetchMock.mockResolvedValueOnce({ key: 'property_type.house', value: 1.15, description: null, updated_at: 'u' })
    const p = await api.updateAdminParameter('property_type.house', 1.15)
    expect(apiFetchMock).toHaveBeenCalledWith('/api/v1/admin/estimate-parameters/property_type.house', { method: 'PUT', body: { value: 1.15 } })
    expect(p).toEqual({ key: 'property_type.house', value: 1.15, description: null, updatedAt: 'u' })
  })

  it('reads status and audit log page', async () => {
    apiFetchMock.mockResolvedValueOnce({ valid: false, problem: 'no price' })
    expect(await api.getAdminPricingStatus()).toEqual({ valid: false, problem: 'no price' })
    apiFetchMock.mockResolvedValueOnce([{ id: 'a1', admin_user_id: 'u', admin_phone: '+998901234567', entity: 'work_prices', entity_id: 'w1', action: 'update', before: { a: 1 }, after: { a: 2 }, created_at: 't' }])
    const log = await api.listAdminAuditLog(50, 100)
    expect(apiFetchMock).toHaveBeenLastCalledWith('/api/v1/admin/audit-log?limit=50&offset=100')
    expect(log[0]).toMatchObject({ entity: 'work_prices', entityId: 'w1', adminPhone: '+998901234567' })
  })
})
