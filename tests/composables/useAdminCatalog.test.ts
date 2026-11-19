import { beforeEach, describe, expect, it, vi } from 'vitest'
import { resetShimState } from '../setup'

const api = {
  listAdminCategories: vi.fn(),
  listAdminWorkTypes: vi.fn(),
  listAdminMaterials: vi.fn(),
  listAdminNorms: vi.fn(),
  listAdminEstimateWorks: vi.fn(),
  listAdminParameters: vi.fn(),
  getAdminPricingStatus: vi.fn(),
  putAdminWorkTypePrice: vi.fn(),
  deleteAdminNorm: vi.fn(),
  updateAdminParameter: vi.fn(),
  listAdminAuditLog: vi.fn(),
}
vi.mock('~/api/admin', () => api)
vi.mock('~/api/client', () => ({
  isApiError: (v: unknown) => typeof v === 'object' && v !== null && 'code' in v,
  toApiError: (e: unknown) => ({ status: 0, code: 'network_error', message: String(e) }),
}))

const { useAdminCatalog, ADMIN_AUDIT_PAGE_SIZE } = await import('~/composables/useAdminCatalog')

const wt = { id: 'w1', categoryId: 'c1', name: 'Покраска', price: null, isActive: true }

beforeEach(() => {
  resetShimState()
  for (const fn of Object.values(api)) fn.mockReset()
  api.listAdminCategories.mockResolvedValue([])
  api.listAdminWorkTypes.mockResolvedValue([wt])
  api.listAdminMaterials.mockResolvedValue([])
  api.listAdminNorms.mockResolvedValue([{ id: 'n1' }, { id: 'n2' }])
  api.listAdminEstimateWorks.mockResolvedValue([])
  api.listAdminParameters.mockResolvedValue([{ key: 'property_type.house', value: 1.1 }])
  api.getAdminPricingStatus.mockResolvedValue({ valid: true, problem: null })
})

describe('useAdminCatalog', () => {
  it('loads every table once and shares it', async () => {
    const a = useAdminCatalog()
    await a.loadCatalog()
    await useAdminCatalog().loadCatalog()
    expect(api.listAdminWorkTypes).toHaveBeenCalledTimes(1)
    expect(a.workTypes.value).toEqual([wt])
    expect(a.status.value).toEqual({ valid: true, problem: null })
    expect(a.loaded.value).toBe(true)
  })

  it('keeps load errors as ApiError', async () => {
    api.listAdminMaterials.mockRejectedValueOnce({ status: 404, code: 'not_found', message: 'Not found' })
    const a = useAdminCatalog()
    await a.loadCatalog()
    expect(a.loadError.value?.code).toBe('not_found')
    expect(a.loaded.value).toBe(false)
  })

  it('saving a price replaces the row and refreshes the status', async () => {
    const a = useAdminCatalog()
    await a.loadCatalog()
    const priced = { ...wt, price: { economy: 1, standard: 2, premium: 3 } }
    api.putAdminWorkTypePrice.mockResolvedValueOnce(priced)
    api.getAdminPricingStatus.mockResolvedValueOnce({ valid: false, problem: 'x' })
    const err = await a.saveWorkTypePrice('w1', { economy: 1, standard: 2, premium: 3 })
    expect(err).toBeNull()
    expect(a.workTypes.value).toEqual([priced])
    expect(a.status.value).toEqual({ valid: false, problem: 'x' })
  })

  it('a rejected write returns the error and changes nothing', async () => {
    const a = useAdminCatalog()
    await a.loadCatalog()
    api.deleteAdminNorm.mockRejectedValueOnce({ status: 409, code: 'pricing_catalog_broken', message: 'm' })
    const err = await a.removeNorm('n1')
    expect(err?.code).toBe('pricing_catalog_broken')
    expect(a.norms.value).toHaveLength(2)
    api.deleteAdminNorm.mockResolvedValueOnce(undefined)
    expect(await a.removeNorm('n1')).toBeNull()
    expect(a.norms.value).toEqual([{ id: 'n2' }])
  })

  it('saveParameter replaces by key', async () => {
    const a = useAdminCatalog()
    await a.loadCatalog()
    api.updateAdminParameter.mockResolvedValueOnce({ key: 'property_type.house', value: 1.2 })
    await a.saveParameter('property_type.house', 1.2)
    expect(a.parameters.value).toEqual([{ key: 'property_type.house', value: 1.2 }])
  })

  it('audit log pages by offset and detects the last page', async () => {
    const a = useAdminCatalog()
    const page = Array.from({ length: ADMIN_AUDIT_PAGE_SIZE }, (_, i) => ({ id: `a${i}` }))
    api.listAdminAuditLog.mockResolvedValueOnce(page)
    await a.loadAudit()
    expect(api.listAdminAuditLog).toHaveBeenLastCalledWith(ADMIN_AUDIT_PAGE_SIZE, 0)
    expect(a.auditHasMore.value).toBe(true)
    api.listAdminAuditLog.mockResolvedValueOnce([{ id: 'last' }])
    await a.loadAudit(true)
    expect(api.listAdminAuditLog).toHaveBeenLastCalledWith(ADMIN_AUDIT_PAGE_SIZE, ADMIN_AUDIT_PAGE_SIZE)
    expect(a.audit.value).toHaveLength(ADMIN_AUDIT_PAGE_SIZE + 1)
    expect(a.auditHasMore.value).toBe(false)
  })
})
