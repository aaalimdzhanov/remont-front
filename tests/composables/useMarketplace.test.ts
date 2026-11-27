import { beforeEach, describe, expect, it, vi } from 'vitest'
import { resetShimState } from '../setup'

const marketplaceApi = {
  createMarketplaceRequest: vi.fn(),
  getMarketplaceRequestForWork: vi.fn(),
  getPublicMarketplaceRequest: vi.fn(),
  cancelMarketplaceRequest: vi.fn(),
  closeMarketplaceRequest: vi.fn(),
  publishMarketplaceRequest: vi.fn(),
  listMyMarketplaceRequests: vi.fn(),
  listOpenMarketplaceRequests: vi.fn(),
  createOffer: vi.fn(),
  listOffersForRequest: vi.fn(),
  listMyOffers: vi.fn(),
  updateOfferStatus: vi.fn(),
}
vi.mock('~/api/marketplace', () => marketplaceApi)

const contractorApi = {
  getContractorOrNull: vi.fn(),
  createContractor: vi.fn(),
  updateContractor: vi.fn(),
  listContractorServices: vi.fn(),
  addContractorService: vi.fn(),
  updateContractorService: vi.fn(),
  deleteContractorService: vi.fn(),
  setContractorServiceStatus: vi.fn(),
  listPortfolioItems: vi.fn(),
  uploadPortfolioItem: vi.fn(),
  deletePortfolioItem: vi.fn(),
  reorderPortfolioItems: vi.fn(),
}
vi.mock('~/api/contractor', () => contractorApi)

const workCatalogApi = {
  getWorkCategories: vi.fn(),
  getWorkTypes: vi.fn(),
}
vi.mock('~/api/workCatalog', () => workCatalogApi)

const projectsApi = {
  getProject: vi.fn(),
}
vi.mock('~/api/projects', () => projectsApi)

let useMarketplace: typeof import('~/composables/useMarketplace')['useMarketplace']

beforeEach(async () => {
  vi.resetModules()
  resetShimState()
  vi.clearAllMocks()
  ;({ useMarketplace } = await import('~/composables/useMarketplace'))
})

const openReq = { id: 'r1', workTypeId: 'wt1', workType: 'Поклейка обоев', quantity: 35.5, unit: 'm2' as const, createdAt: 'c1', location: null }
const privateReq = { id: 'r1', projectWorkId: 'pw1', quantity: 35.5, unit: 'm2' as const, status: 'open' as const, createdAt: 'c1', updatedAt: 'u1' }
const draftReq = { id: 'r1', projectWorkId: 'pw1', quantity: 35.5, unit: 'm2' as const, status: 'draft' as const, createdAt: 'c1', updatedAt: 'u1' }
const offer = { id: 'o1', marketplaceRequestId: 'r1', contractorId: 'ct1', price: 1500000, comment: null, status: 'pending' as const, createdAt: 'c1', updatedAt: 'u1' }

describe('useMarketplace — work request status cache (ProjectWorkCard)', () => {
  it('checkWorkRequest caches "none" on a 404 (no request yet), not an error', async () => {
    marketplaceApi.getMarketplaceRequestForWork.mockRejectedValueOnce({ status: 404, code: 'marketplace_request_not_found', message: 'not found' })
    const mp = useMarketplace()
    await mp.checkWorkRequest('p1', 'w1')
    expect(mp.workRequestCache.value.w1).toBe('none')
  })

  it('checkWorkRequest caches the real request object when one exists', async () => {
    marketplaceApi.getMarketplaceRequestForWork.mockResolvedValueOnce(privateReq)
    const mp = useMarketplace()
    await mp.checkWorkRequest('p1', 'w1')
    expect(mp.workRequestCache.value.w1).toEqual(privateReq)
  })

  it('does not fire a second request for the same workId while one is already in flight', async () => {
    let resolve: (v: unknown) => void = () => {}
    marketplaceApi.getMarketplaceRequestForWork.mockReturnValueOnce(new Promise((r) => { resolve = r }))
    const mp = useMarketplace()
    const first = mp.checkWorkRequest('p1', 'w1')
    await mp.checkWorkRequest('p1', 'w1') // should be a no-op while first is pending
    expect(marketplaceApi.getMarketplaceRequestForWork).toHaveBeenCalledTimes(1)
    resolve(privateReq)
    await first
  })
})

// Marketplace request plan thumbnail v1 — see MarketplaceProjectPlanThumbnail.vue.
// Same dedup-by-key/loading-guard shape as checkWorkRequest above, keyed by
// projectId (not requestId): several of the owner's own requests often
// share one project.
describe('useMarketplace — project preview cache (plan thumbnail)', () => {
  const project = { id: 'p1', name: 'My house', status: 'draft', building: { schema: 1, project: {}, building: { id: 'p1', type: 'house', dimensions: { width: 10, length: 8 }, floors: [], rooms: [], walls: [], openings: [], stairs: [], roof: null, elements: [] }, calculated: {} }, createdAt: 'c1', updatedAt: 'u1', location: null }

  it('loadProjectPreview fetches and caches the project by id', async () => {
    projectsApi.getProject.mockResolvedValueOnce(project)
    const mp = useMarketplace()
    await mp.loadProjectPreview('p1')
    expect(mp.projectPreviewCache.value.p1).toEqual(project)
  })

  it('does not fire a second request for the same projectId once cached', async () => {
    projectsApi.getProject.mockResolvedValueOnce(project)
    const mp = useMarketplace()
    await mp.loadProjectPreview('p1')
    await mp.loadProjectPreview('p1')
    expect(projectsApi.getProject).toHaveBeenCalledTimes(1)
  })

  it('does not fire a second request for the same projectId while one is already in flight', async () => {
    let resolve: (v: unknown) => void = () => {}
    projectsApi.getProject.mockReturnValueOnce(new Promise((r) => { resolve = r }))
    const mp = useMarketplace()
    const first = mp.loadProjectPreview('p1')
    await mp.loadProjectPreview('p1') // should be a no-op while first is pending
    expect(projectsApi.getProject).toHaveBeenCalledTimes(1)
    resolve(project)
    await first
  })

  it('caches null on a 404 (project deleted/not found) — an honest fallback, not an error', async () => {
    projectsApi.getProject.mockRejectedValueOnce({ status: 404, code: 'project_not_found', message: 'not found' })
    const mp = useMarketplace()
    await mp.loadProjectPreview('p1')
    expect(mp.projectPreviewCache.value.p1).toBeNull()
  })

  it('does not cache a network/500 error, so a later call can retry', async () => {
    projectsApi.getProject.mockRejectedValueOnce({ status: 500, code: 'internal_error', message: 'boom' })
    const mp = useMarketplace()
    await mp.loadProjectPreview('p1')
    expect('p1' in mp.projectPreviewCache.value).toBe(false)

    projectsApi.getProject.mockResolvedValueOnce(project)
    await mp.loadProjectPreview('p1')
    expect(mp.projectPreviewCache.value.p1).toEqual(project)
  })
})

describe('useMarketplace — creating a request ("Найти мастера")', () => {
  it('createRequestForWork adds to myRequests and warms the per-work cache with the real response', async () => {
    marketplaceApi.createMarketplaceRequest.mockResolvedValueOnce(privateReq)
    const mp = useMarketplace()
    const result = await mp.createRequestForWork('p1', 'pw1', 'room1')
    expect(result).toEqual(privateReq)
    // myRequests needs project_id/room_id (see MarketplaceRequestListItem)
    // for the plan thumbnail — createMarketplaceRequest's response doesn't
    // carry either, so they're filled in from the already-known
    // projectId/roomId arguments.
    expect(mp.myRequests.value).toEqual([{ ...privateReq, projectId: 'p1', roomId: 'room1' }])
  })

  it('createRequestForWork records roomId: null for a project-level work item', async () => {
    marketplaceApi.createMarketplaceRequest.mockResolvedValueOnce(privateReq)
    const mp = useMarketplace()
    await mp.createRequestForWork('p1', 'pw1', null)
    expect(mp.myRequests.value[0]?.roomId).toBeNull()
  })

  it('guards against double-submit while a create is already in flight', async () => {
    let resolve: (v: unknown) => void = () => {}
    marketplaceApi.createMarketplaceRequest.mockReturnValueOnce(new Promise((r) => { resolve = r }))
    const mp = useMarketplace()
    const first = mp.createRequestForWork('p1', 'w1', null)
    const second = await mp.createRequestForWork('p1', 'w1', null)
    expect(second).toBeNull()
    expect(marketplaceApi.createMarketplaceRequest).toHaveBeenCalledTimes(1)
    resolve(privateReq)
    await first
  })
})

// Draft → Publish v1 — createRequestForWork now yields 'draft' (see
// api/marketplace.ts), and publishRequest is the only way to move it to
// 'open'. Same requestActionId guard family as cancel/close.
describe('useMarketplace — publishing a draft request', () => {
  it('createRequestForWork returns a draft, not an open request', async () => {
    marketplaceApi.createMarketplaceRequest.mockResolvedValueOnce(draftReq)
    const mp = useMarketplace()
    const result = await mp.createRequestForWork('p1', 'pw1', null)
    expect(result?.status).toBe('draft')
  })

  it('publishRequest updates myRequests/workRequestCache to the now-open request', async () => {
    marketplaceApi.createMarketplaceRequest.mockResolvedValueOnce(draftReq)
    const mp = useMarketplace()
    await mp.createRequestForWork('p1', 'pw1', null)

    marketplaceApi.publishMarketplaceRequest.mockResolvedValueOnce({ ...draftReq, status: 'open' })
    const result = await mp.publishRequest('p1', 'pw1')

    expect(result?.status).toBe('open')
    expect(mp.myRequests.value[0]?.status).toBe('open')
    expect(mp.workRequestCache.value.pw1).toMatchObject({ status: 'open' })
  })

  it('publishRequest POSTs to the project/work-scoped publish path', async () => {
    marketplaceApi.publishMarketplaceRequest.mockResolvedValueOnce({ ...draftReq, status: 'open' })
    const mp = useMarketplace()
    await mp.publishRequest('p1', 'pw1')
    expect(marketplaceApi.publishMarketplaceRequest).toHaveBeenCalledWith('p1', 'pw1')
  })

  it('guards against a double-click publish while one is already in flight', async () => {
    let resolve: (v: unknown) => void = () => {}
    marketplaceApi.publishMarketplaceRequest.mockReturnValueOnce(new Promise((r) => { resolve = r }))
    const mp = useMarketplace()
    const first = mp.publishRequest('p1', 'pw1')
    const second = await mp.publishRequest('p1', 'pw1')
    expect(second).toBeNull()
    expect(marketplaceApi.publishMarketplaceRequest).toHaveBeenCalledTimes(1)
    resolve({ ...draftReq, status: 'open' })
    await first
  })

  it('a 409 invalid_transition surfaces via publishRequestError and refreshes the real current status', async () => {
    marketplaceApi.publishMarketplaceRequest.mockRejectedValueOnce({ status: 409, code: 'invalid_transition', message: 'This marketplace request cannot change to that status from its current state' })
    marketplaceApi.getMarketplaceRequestForWork.mockResolvedValueOnce({ ...draftReq, status: 'cancelled' })
    const mp = useMarketplace()

    const result = await mp.publishRequest('p1', 'pw1')

    expect(result).toBeNull()
    expect(mp.publishRequestError.value?.code).toBe('invalid_transition')
    // publishRequest re-fetches the real state instead of leaving the UI
    // thinking it is still a publishable draft (see задание, секция ERROR
    // HANDLING: "обновить данные request; показать актуальный статус").
    expect(marketplaceApi.getMarketplaceRequestForWork).toHaveBeenCalledWith('p1', 'pw1')
    await vi.waitFor(() => expect(mp.workRequestCache.value.pw1).toMatchObject({ status: 'cancelled' }))
  })

  it('a network/500 error also surfaces via publishRequestError, not a silent failure', async () => {
    marketplaceApi.publishMarketplaceRequest.mockRejectedValueOnce({ status: 500, code: 'internal_error', message: 'boom' })
    marketplaceApi.getMarketplaceRequestForWork.mockRejectedValueOnce({ status: 500, code: 'internal_error', message: 'boom' })
    const mp = useMarketplace()

    const result = await mp.publishRequest('p1', 'pw1')

    expect(result).toBeNull()
    expect(mp.publishRequestError.value?.code).toBe('internal_error')
  })
})

describe('useMarketplace — open requests warm the best-effort title cache', () => {
  it('loadOpenRequests populates requestTitleCache with real work_type data seen this session', async () => {
    marketplaceApi.listOpenMarketplaceRequests.mockResolvedValueOnce({ items: [openReq], total: 1 })
    const mp = useMarketplace()
    await mp.loadOpenRequests()
    expect(mp.openRequests.value).toEqual([openReq])
    expect(mp.requestTitleCache.value.r1).toEqual(openReq)
  })
})

// Public Marketplace v1: loadOpenRequests is the one call a guest page makes
// on mount (see pages/marketplace/index.vue, requests/[id].vue) — it must
// work standalone, without loadMyRequests/loadContractor ever being called,
// and recover cleanly on retry (see задание, секция TESTS: "guest loading;
// success; error; retry").
describe('useMarketplace — loadOpenRequests as a guest (no auth-required calls)', () => {
  it('surfaces a network/server error via openRequestsError, not a thrown exception', async () => {
    marketplaceApi.listOpenMarketplaceRequests.mockRejectedValueOnce({ status: 0, code: 'network_error', message: 'Не удалось подключиться к серверу.' })
    const mp = useMarketplace()
    await mp.loadOpenRequests()
    expect(mp.openRequests.value).toEqual([])
    expect(mp.openRequestsError.value?.code).toBe('network_error')
    expect(mp.openRequestsLoading.value).toBe(false)
  })

  it('retrying loadOpenRequests after an error clears the error and populates the list', async () => {
    marketplaceApi.listOpenMarketplaceRequests.mockRejectedValueOnce({ status: 500, code: 'internal_error', message: 'Internal server error' })
    const mp = useMarketplace()
    await mp.loadOpenRequests()
    expect(mp.openRequestsError.value).not.toBeNull()

    marketplaceApi.listOpenMarketplaceRequests.mockResolvedValueOnce({ items: [openReq], total: 1 })
    await mp.loadOpenRequests()
    expect(mp.openRequestsError.value).toBeNull()
    expect(mp.openRequests.value).toEqual([openReq])
  })

  it('never calls the authenticated ListMine/contractor endpoints on its own', async () => {
    marketplaceApi.listOpenMarketplaceRequests.mockResolvedValueOnce({ items: [openReq], total: 1 })
    const mp = useMarketplace()
    await mp.loadOpenRequests()
    expect(marketplaceApi.listMyMarketplaceRequests).not.toHaveBeenCalled()
    expect(contractorApi.getContractorOrNull).not.toHaveBeenCalled()
  })
})

// Marketplace Request Detail v2 — loadRequestDetail() is the single public
// call pages/marketplace/requests/[id].vue makes for ANY viewer (guest,
// owner, or contractor) to learn what the request actually is. See задание,
// секция TESTS: "guest; client owner; contractor; stranger; 404; retry".
const publicReq = { id: 'r1', workTypeId: 'wt1', workType: 'Поклейка обоев', quantity: 35.5, unit: 'm2' as const, status: 'open' as const, createdAt: 'c1', location: null }

describe('useMarketplace — loadRequestDetail (public, any status)', () => {
  it('populates requestDetail on success', async () => {
    marketplaceApi.getPublicMarketplaceRequest.mockResolvedValueOnce(publicReq)
    const mp = useMarketplace()
    await mp.loadRequestDetail('r1')
    expect(marketplaceApi.getPublicMarketplaceRequest).toHaveBeenCalledWith('r1')
    expect(mp.requestDetail.value).toEqual(publicReq)
    expect(mp.requestDetailLoading.value).toBe(false)
    expect(mp.requestDetailError.value).toBeNull()
  })

  it('caches a 404 as requestDetail = null, not an error (stranger/unknown id)', async () => {
    marketplaceApi.getPublicMarketplaceRequest.mockRejectedValueOnce({ status: 404, code: 'marketplace_request_not_found', message: 'not found' })
    const mp = useMarketplace()
    await mp.loadRequestDetail('does-not-exist')
    expect(mp.requestDetail.value).toBeNull()
    expect(mp.requestDetailError.value).toBeNull()
  })

  it('surfaces a network/server error via requestDetailError, leaving requestDetail unset (not a false not-found)', async () => {
    marketplaceApi.getPublicMarketplaceRequest.mockRejectedValueOnce({ status: 500, code: 'internal_error', message: 'Internal server error' })
    const mp = useMarketplace()
    await mp.loadRequestDetail('r1')
    expect(mp.requestDetail.value).toBeUndefined()
    expect(mp.requestDetailError.value?.code).toBe('internal_error')
  })

  it('retrying after an error clears the error and populates requestDetail', async () => {
    marketplaceApi.getPublicMarketplaceRequest.mockRejectedValueOnce({ status: 0, code: 'network_error', message: 'offline' })
    const mp = useMarketplace()
    await mp.loadRequestDetail('r1')
    expect(mp.requestDetailError.value).not.toBeNull()

    marketplaceApi.getPublicMarketplaceRequest.mockResolvedValueOnce(publicReq)
    await mp.loadRequestDetail('r1')
    expect(mp.requestDetailError.value).toBeNull()
    expect(mp.requestDetail.value).toEqual(publicReq)
  })

  it('resets requestDetail to undefined at the start of every call, so a stale previous request never flashes', async () => {
    marketplaceApi.getPublicMarketplaceRequest.mockResolvedValueOnce(publicReq)
    const mp = useMarketplace()
    await mp.loadRequestDetail('r1')
    expect(mp.requestDetail.value).toEqual(publicReq)

    let sawUndefinedMidFlight = false
    marketplaceApi.getPublicMarketplaceRequest.mockImplementationOnce(async () => {
      sawUndefinedMidFlight = mp.requestDetail.value === undefined
      return { ...publicReq, id: 'r2', workType: 'Другая работа' }
    })
    await mp.loadRequestDetail('r2')
    expect(sawUndefinedMidFlight).toBe(true)
    expect(mp.requestDetail.value?.id).toBe('r2')
  })
})

describe('useMarketplace — offers', () => {
  it('submitOffer adds the created offer to myOffers, using the backend-returned (int64) price verbatim', async () => {
    marketplaceApi.createOffer.mockResolvedValueOnce(offer)
    const mp = useMarketplace()
    const result = await mp.submitOffer('r1', { price: 1500000, comment: null })
    expect(result).toEqual(offer)
    expect(mp.myOffers.value).toEqual([offer])
  })

  it('setOfferStatus updates the offer in both requestOffers and myOffers wherever present', async () => {
    const mp = useMarketplace()
    mp.requestOffers.value = [offer]
    mp.myOffers.value = [offer]
    marketplaceApi.updateOfferStatus.mockResolvedValueOnce({ ...offer, status: 'accepted' })
    const ok = await mp.setOfferStatus('o1', 'accepted')
    expect(ok).toBe(true)
    expect(mp.requestOffers.value[0]!.status).toBe('accepted')
    expect(mp.myOffers.value[0]!.status).toBe('accepted')
  })

  it('surfaces a 409 offer_already_accepted conflict as offerActionError without mutating local state', async () => {
    const mp = useMarketplace()
    mp.requestOffers.value = [offer]
    marketplaceApi.updateOfferStatus.mockRejectedValueOnce({ status: 409, code: 'offer_already_accepted', message: 'This marketplace request already has an accepted offer' })
    const ok = await mp.setOfferStatus('o1', 'accepted')
    expect(ok).toBe(false)
    expect(mp.offerActionError.value?.code).toBe('offer_already_accepted')
    expect(mp.requestOffers.value[0]!.status).toBe('pending') // не изменилось локально без успешного ответа
  })
})

describe('useMarketplace — contractor profile gate', () => {
  it('loadContractor sets contractor to null when none exists yet (getContractorOrNull resolves null)', async () => {
    contractorApi.getContractorOrNull.mockResolvedValueOnce(null)
    const mp = useMarketplace()
    await mp.loadContractor()
    expect(mp.contractor.value).toBeNull()
  })

  it('createContractorProfile stores the created profile on success', async () => {
    const created = { id: 'c1', name: 'Азиз', description: '', phone: '+998901234567', status: 'active', createdAt: 'c', updatedAt: 'c' }
    contractorApi.createContractor.mockResolvedValueOnce(created)
    const mp = useMarketplace()
    const ok = await mp.createContractorProfile({ name: 'Азиз', description: '', phone: '+998901234567' })
    expect(ok).toBe(true)
    expect(mp.contractor.value).toEqual(created)
  })

  it('updateContractorProfile stores the updated profile using its own loading/error state, not createContractorProfile\'s', async () => {
    const updated = { id: 'c1', name: 'Азиз Улугбекович', description: 'Плитка', phone: '+998901234567', status: 'active', createdAt: 'c', updatedAt: 'u2' }
    contractorApi.updateContractor.mockResolvedValueOnce(updated)
    const mp = useMarketplace()
    const ok = await mp.updateContractorProfile({ name: 'Азиз Улугбекович', description: 'Плитка', phone: '+998901234567' })
    expect(ok).toBe(true)
    expect(mp.contractor.value).toEqual(updated)
    expect(mp.isSavingContractor.value).toBe(false)
  })

  it('updateContractorProfile surfaces a failure via saveContractorError without touching contractorError', async () => {
    contractorApi.updateContractor.mockRejectedValueOnce({ status: 400, code: 'invalid_request', message: 'name is required' })
    const mp = useMarketplace()
    const ok = await mp.updateContractorProfile({ name: '', description: '', phone: '' })
    expect(ok).toBe(false)
    expect(mp.saveContractorError.value?.code).toBe('invalid_request')
    expect(mp.contractorError.value).toBeNull()
  })
})

describe('useMarketplace — ContractorService list (Мои услуги)', () => {
  const service = { id: 's1', workTypeId: 'wt1', workType: 'Поклейка обоев', unit: 'm2' as const, priceFrom: 150000, priceTo: 300000, isActive: true, createdAt: 'c1', updatedAt: 'u1' }

  it('loadServices populates services from listContractorServices', async () => {
    contractorApi.listContractorServices.mockResolvedValueOnce([service])
    const mp = useMarketplace()
    await mp.loadServices()
    expect(mp.services.value).toEqual([service])
  })

  it('addService appends the created service to the list on success', async () => {
    contractorApi.addContractorService.mockResolvedValueOnce(service)
    const mp = useMarketplace()
    const created = await mp.addService({ work_type_id: 'wt1', price_from: 150000, price_to: 300000 })
    expect(created).toEqual(service)
    expect(mp.services.value).toEqual([service])
  })

  it('addService surfaces a 409 duplicate as addServiceError without adding a local placeholder', async () => {
    contractorApi.addContractorService.mockRejectedValueOnce({ status: 409, code: 'contractor_service_already_exists', message: 'This work type is already in your service list' })
    const mp = useMarketplace()
    const created = await mp.addService({ work_type_id: 'wt1', price_from: null, price_to: null })
    expect(created).toBeNull()
    expect(mp.addServiceError.value?.code).toBe('contractor_service_already_exists')
    expect(mp.services.value).toEqual([])
  })

  it('updateService replaces the matching service in place, using serviceActionId to guard concurrent calls', async () => {
    const mp = useMarketplace()
    mp.services.value = [service]
    contractorApi.updateContractorService.mockResolvedValueOnce({ ...service, priceFrom: 200000 })
    const ok = await mp.updateService('s1', { price_from: 200000, price_to: 300000 })
    expect(ok).toBe(true)
    expect(mp.services.value[0]!.priceFrom).toBe(200000)
  })

  it('deleteService removes the service from the list on success', async () => {
    const mp = useMarketplace()
    mp.services.value = [service]
    contractorApi.deleteContractorService.mockResolvedValueOnce(undefined)
    const ok = await mp.deleteService('s1')
    expect(ok).toBe(true)
    expect(mp.services.value).toEqual([])
  })

  it('deleteService keeps the service on a failed delete and surfaces serviceActionError', async () => {
    const mp = useMarketplace()
    mp.services.value = [service]
    contractorApi.deleteContractorService.mockRejectedValueOnce({ status: 404, code: 'contractor_service_not_found', message: 'not found' })
    const ok = await mp.deleteService('s1')
    expect(ok).toBe(false)
    expect(mp.services.value).toEqual([service])
    expect(mp.serviceActionError.value?.code).toBe('contractor_service_not_found')
  })

  // addService — один и тот же POST создаёт НОВУЮ услугу (другой work_type)
  // или РЕАКТИВИРУЕТ отключённую (backend находит существующую строку по
  // UNIQUE(contractor_id, work_type_id) и возвращает её тот же id — см.
  // app/api/contractor.ts). upsert по id в composable не даёт списку
  // задвоиться на реактивации.
  it('addService upserts by id instead of appending a duplicate when reactivating an existing service', async () => {
    const mp = useMarketplace()
    mp.services.value = [{ ...service, isActive: false }]
    contractorApi.addContractorService.mockResolvedValueOnce({ ...service, isActive: true })

    const result = await mp.addService({ work_type_id: 'wt1', price_from: 150000, price_to: 300000 })

    expect(result?.isActive).toBe(true)
    expect(mp.services.value).toHaveLength(1)
    expect(mp.services.value[0]).toEqual({ ...service, isActive: true })
  })

  it('addService still appends when the work type is genuinely new (no existing id to match)', async () => {
    const mp = useMarketplace()
    const other = { ...service, id: 's1' }
    mp.services.value = [other]
    const created = { ...service, id: 's2', workTypeId: 'wt2', workType: 'Укладка плитки' }
    contractorApi.addContractorService.mockResolvedValueOnce(created)

    await mp.addService({ work_type_id: 'wt2', price_from: null, price_to: null })

    expect(mp.services.value).toEqual([other, created])
  })

  describe('setServiceStatus (PATCH .../status — включение/отключение)', () => {
    it('optimistically flips isActive immediately, then confirms with the backend response', async () => {
      const mp = useMarketplace()
      mp.services.value = [service]
      let resolveFn!: (v: typeof service) => void
      contractorApi.setContractorServiceStatus.mockReturnValueOnce(new Promise((resolve) => { resolveFn = resolve }))

      const promise = mp.setServiceStatus('s1', false)
      // Оптимистично — до ответа backend — уже отражено в списке.
      expect(mp.services.value[0]!.isActive).toBe(false)
      expect(mp.serviceActionId.value).toBe('s1')

      resolveFn({ ...service, isActive: false })
      const ok = await promise
      expect(ok).toBe(true)
      expect(mp.services.value[0]!.isActive).toBe(false)
      expect(mp.serviceActionId.value).toBeNull()
    })

    it('rolls back to the PREVIOUS state of that one service on error, and surfaces a message', async () => {
      const mp = useMarketplace()
      mp.services.value = [service] // isActive: true
      contractorApi.setContractorServiceStatus.mockRejectedValueOnce({ status: 500, code: 'internal_error', message: 'Внутренняя ошибка сервера.' })

      const ok = await mp.setServiceStatus('s1', false)

      expect(ok).toBe(false)
      expect(mp.services.value[0]).toEqual(service) // rolled back, including isActive:true
      expect(mp.serviceActionError.value?.code).toBe('internal_error')
    })

    it('does not delete the service or alter its prices — only is_active round-trips', async () => {
      const mp = useMarketplace()
      mp.services.value = [service]
      contractorApi.setContractorServiceStatus.mockResolvedValueOnce({ ...service, isActive: false })

      await mp.setServiceStatus('s1', false)

      expect(mp.services.value).toHaveLength(1)
      expect(mp.services.value[0]!.priceFrom).toBe(150000)
      expect(mp.services.value[0]!.priceTo).toBe(300000)
    })

    it('ignores a second toggle while one is already in flight (serviceActionId guard, same pattern as update/delete)', async () => {
      const mp = useMarketplace()
      mp.services.value = [service]
      let resolveFn!: (v: typeof service) => void
      contractorApi.setContractorServiceStatus.mockReturnValueOnce(new Promise((resolve) => { resolveFn = resolve }))

      const first = mp.setServiceStatus('s1', false)
      const second = mp.setServiceStatus('s1', true) // fired while the first is still pending

      resolveFn({ ...service, isActive: false })
      const [firstOk, secondOk] = await Promise.all([first, second])

      expect(firstOk).toBe(true)
      expect(secondOk).toBe(false)
      expect(contractorApi.setContractorServiceStatus).toHaveBeenCalledTimes(1)
    })
  })
})

describe('useMarketplace — Portfolio ("Мои работы")', () => {
  const item1 = { id: 'p1', imageUrl: 'http://host/p1.jpg', title: 'Ремонт кухни', description: 'До и после', sortOrder: 0, createdAt: 'c1', updatedAt: 'u1' }
  const item2 = { id: 'p2', imageUrl: 'http://host/p2.jpg', title: 'Ремонт ванной', description: '', sortOrder: 1, createdAt: 'c2', updatedAt: 'u2' }

  it('loadPortfolio populates portfolio from listPortfolioItems', async () => {
    contractorApi.listPortfolioItems.mockResolvedValueOnce([item1, item2])
    const mp = useMarketplace()
    await mp.loadPortfolio()
    expect(mp.portfolio.value).toEqual([item1, item2])
  })

  it('loadPortfolio surfaces a load failure via portfolioError without touching the list', async () => {
    contractorApi.listPortfolioItems.mockRejectedValueOnce({ status: 500, code: 'internal_error', message: 'boom' })
    const mp = useMarketplace()
    await mp.loadPortfolio()
    expect(mp.portfolio.value).toEqual([])
    expect(mp.portfolioError.value?.code).toBe('internal_error')
  })

  it('uploadPortfolio appends the backend-returned item to the list — no extra GET', async () => {
    contractorApi.uploadPortfolioItem.mockResolvedValueOnce(item1)
    const mp = useMarketplace()
    const file = new File([new Uint8Array(10)], 'kitchen.jpg', { type: 'image/jpeg' })
    const created = await mp.uploadPortfolio(file, 'Ремонт кухни', 'До и после')
    expect(created).toEqual(item1)
    expect(mp.portfolio.value).toEqual([item1])
    expect(contractorApi.listPortfolioItems).not.toHaveBeenCalled()
  })

  it('uploadPortfolio surfaces an error via uploadPortfolioError and leaves the list untouched', async () => {
    contractorApi.uploadPortfolioItem.mockRejectedValueOnce({ status: 415, code: 'unsupported_media_type', message: 'Only JPEG, PNG, and WebP images are allowed' })
    const mp = useMarketplace()
    const file = new File([new Uint8Array(10)], 'kitchen.gif', { type: 'image/gif' })
    const created = await mp.uploadPortfolio(file, '', '')
    expect(created).toBeNull()
    expect(mp.portfolio.value).toEqual([])
    expect(mp.uploadPortfolioError.value?.code).toBe('unsupported_media_type')
  })

  it('guards against a double-submit upload while one is already in flight', async () => {
    let resolve: (v: unknown) => void = () => {}
    contractorApi.uploadPortfolioItem.mockReturnValueOnce(new Promise((r) => { resolve = r }))
    const mp = useMarketplace()
    const file = new File([new Uint8Array(10)], 'kitchen.jpg', { type: 'image/jpeg' })
    const first = mp.uploadPortfolio(file, '', '')
    const second = await mp.uploadPortfolio(file, '', '')
    expect(second).toBeNull()
    expect(contractorApi.uploadPortfolioItem).toHaveBeenCalledTimes(1)
    resolve(item1)
    await first
  })

  it('deletePortfolio removes the item from the list on success', async () => {
    const mp = useMarketplace()
    mp.portfolio.value = [item1, item2]
    contractorApi.deletePortfolioItem.mockResolvedValueOnce(undefined)
    const ok = await mp.deletePortfolio('p1')
    expect(ok).toBe(true)
    expect(mp.portfolio.value).toEqual([item2])
  })

  it('deletePortfolio keeps the item on a failed delete and surfaces portfolioActionError', async () => {
    const mp = useMarketplace()
    mp.portfolio.value = [item1]
    contractorApi.deletePortfolioItem.mockRejectedValueOnce({ status: 404, code: 'portfolio_item_not_found', message: 'not found' })
    const ok = await mp.deletePortfolio('p1')
    expect(ok).toBe(false)
    expect(mp.portfolio.value).toEqual([item1])
    expect(mp.portfolioActionError.value?.code).toBe('portfolio_item_not_found')
  })

  it('guards against concurrent deletes (busy portfolioActionId blocks a second call)', async () => {
    let resolve: (v: unknown) => void = () => {}
    contractorApi.deletePortfolioItem.mockReturnValueOnce(new Promise((r) => { resolve = r }))
    const mp = useMarketplace()
    mp.portfolio.value = [item1, item2]
    const first = mp.deletePortfolio('p1')
    const second = await mp.deletePortfolio('p2')
    expect(second).toBe(false)
    expect(contractorApi.deletePortfolioItem).toHaveBeenCalledTimes(1)
    resolve(undefined)
    await first
  })

  it('reorderPortfolio applies the optimistic order immediately, then replaces it with the backend response', async () => {
    const mp = useMarketplace()
    mp.portfolio.value = [item1, item2]
    let resolve: (v: unknown) => void = () => {}
    contractorApi.reorderPortfolioItems.mockReturnValueOnce(new Promise((r) => { resolve = r }))

    const promise = mp.reorderPortfolio([item2, item1])
    // Оптимистично применилось сразу, до ответа backend.
    expect(mp.portfolio.value).toEqual([item2, item1])

    resolve([{ ...item2, sortOrder: 0 }, { ...item1, sortOrder: 1 }])
    const ok = await promise
    expect(ok).toBe(true)
    expect(mp.portfolio.value).toEqual([{ ...item2, sortOrder: 0 }, { ...item1, sortOrder: 1 }])
    expect(contractorApi.reorderPortfolioItems).toHaveBeenCalledWith({
      items: [{ id: 'p2', sort_order: 0 }, { id: 'p1', sort_order: 1 }],
    })
  })

  it('reorderPortfolio rolls back to the previous order on backend failure', async () => {
    const mp = useMarketplace()
    mp.portfolio.value = [item1, item2]
    contractorApi.reorderPortfolioItems.mockRejectedValueOnce({ status: 400, code: 'invalid_request', message: 'boom' })

    const ok = await mp.reorderPortfolio([item2, item1])
    expect(ok).toBe(false)
    expect(mp.portfolio.value).toEqual([item1, item2]) // откат к исходному порядку
    expect(mp.reorderPortfolioError.value?.code).toBe('invalid_request')
  })

  it('guards against overlapping reorder calls', async () => {
    const mp = useMarketplace()
    mp.portfolio.value = [item1, item2]
    let resolve: (v: unknown) => void = () => {}
    contractorApi.reorderPortfolioItems.mockReturnValueOnce(new Promise((r) => { resolve = r }))

    const first = mp.reorderPortfolio([item2, item1])
    const second = await mp.reorderPortfolio([item1, item2])
    expect(second).toBe(false)
    expect(contractorApi.reorderPortfolioItems).toHaveBeenCalledTimes(1)
    resolve([item2, item1])
    await first
  })
})

describe('useMarketplace — /marketplace request filters', () => {
  it('resetRequestFilters restores defaults after setRequestFilter changed them', async () => {
    const mp = useMarketplace()
    mp.setRequestFilter({ categoryId: 'cat1', workTypeId: 'wt1', quantityMin: 5 })
    expect(mp.requestFilters.value).toMatchObject({ categoryId: 'cat1', workTypeId: 'wt1', quantityMin: 5 })
    mp.resetRequestFilters()
    expect(mp.requestFilters.value).toEqual({ categoryId: null, workTypeId: null, quantityMin: null, quantityMax: null, sort: 'newest', city: null })
  })

  it('loadOpenRequests sends the filters to the backend and keeps total', async () => {
    marketplaceApi.listOpenMarketplaceRequests.mockResolvedValueOnce({ items: [openReq], total: 41 })
    const mp = useMarketplace()
    mp.setRequestFilter({ categoryId: 'cat-walls', city: 'Ташкент' })
    await mp.loadOpenRequests()
    expect(marketplaceApi.listOpenMarketplaceRequests).toHaveBeenCalledWith(expect.objectContaining({ categoryId: 'cat-walls', city: 'Ташкент', offset: 0, limit: 20 }))
    expect(mp.openRequestsTotal.value).toBe(41)
    expect(mp.hasMoreOpenRequests.value).toBe(true)
  })

  it('does not reload the same filters, but force does', async () => {
    marketplaceApi.listOpenMarketplaceRequests.mockResolvedValue({ items: [openReq], total: 1 })
    const mp = useMarketplace()
    await mp.loadOpenRequests()
    await mp.loadOpenRequests()
    expect(marketplaceApi.listOpenMarketplaceRequests).toHaveBeenCalledTimes(1)
    await mp.loadOpenRequests({ force: true })
    expect(marketplaceApi.listOpenMarketplaceRequests).toHaveBeenCalledTimes(2)
  })

  it('loadMoreOpenRequests appends the next page from offset = loaded count, skipping duplicates', async () => {
    const r = (id: string) => ({ ...openReq, id })
    marketplaceApi.listOpenMarketplaceRequests.mockResolvedValueOnce({ items: [r('a'), r('b')], total: 3 })
    const mp = useMarketplace()
    await mp.loadOpenRequests()
    marketplaceApi.listOpenMarketplaceRequests.mockResolvedValueOnce({ items: [r('b'), r('c')], total: 3 })
    await mp.loadMoreOpenRequests()
    expect(marketplaceApi.listOpenMarketplaceRequests).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 2 }))
    expect(mp.openRequests.value.map(x => x.id)).toEqual(['a', 'b', 'c'])
    expect(mp.hasMoreOpenRequests.value).toBe(false)
  })

  it('a late answer for old filters does not overwrite the new list', async () => {
    let resolveOld: (v: unknown) => void = () => {}
    marketplaceApi.listOpenMarketplaceRequests.mockReturnValueOnce(new Promise((res) => { resolveOld = res }))
    const mp = useMarketplace()
    const old = mp.loadOpenRequests()
    marketplaceApi.listOpenMarketplaceRequests.mockResolvedValueOnce({ items: [{ ...openReq, id: 'new' }], total: 1 })
    mp.setRequestFilter({ workTypeId: 'wt9' })
    await mp.loadOpenRequests()
    resolveOld({ items: [{ ...openReq, id: 'old' }], total: 1 })
    await old
    expect(mp.openRequests.value.map(x => x.id)).toEqual(['new'])
    expect(mp.openRequestsLoading.value).toBe(false)
  })
})
