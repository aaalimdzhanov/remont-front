import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { MarketplaceRequest, Project } from '~/api/types'
import { resetShimState } from '../setup'

const marketplaceApi = {
  getMarketplaceRequestForWork: vi.fn(),
  publishMarketplaceRequest: vi.fn(),
  updateMarketplaceRequestDetails: vi.fn(),
  uploadMarketplaceRequestPhoto: vi.fn(),
  deleteMarketplaceRequestPhoto: vi.fn(),
}
vi.mock('~/api/marketplace', () => marketplaceApi)

const projectsApi = { getProject: vi.fn(), updateProject: vi.fn() }
vi.mock('~/api/projects', () => projectsApi)

const projectWorksApi = { listProjectWorks: vi.fn() }
vi.mock('~/api/projectWorks', () => projectWorksApi)

const workCatalogApi = { getWorkTypes: vi.fn() }
vi.mock('~/api/workCatalog', () => workCatalogApi)

const { useRequestDetails } = await import('~/composables/useRequestDetails')

function draft(overrides: Partial<MarketplaceRequest> = {}): MarketplaceRequest {
  return {
    id: 'mr1', projectWorkId: 'w1', quantity: 55.5, unit: 'm2', status: 'draft',
    description: '', startPreference: null, materials: null, photos: [],
    createdAt: '2026-11-22T00:00:00Z', updatedAt: '2026-11-22T00:00:00Z',
    ...overrides,
  }
}

function project(location: Project['location'] = null): Project {
  return {
    id: 'p1', name: 'Ремонт дома', status: 'draft', location,
    createdAt: '', updatedAt: '',
    building: { building: { type: 'house', rooms: [{ id: 'room-1', name: 'Гостиная' }] } } as unknown as Project['building'],
  }
}

function file(type = 'image/png', size = 100): File {
  return { type, size, name: 'x' } as unknown as File
}

beforeEach(() => {
  resetShimState()
  vi.clearAllMocks()
  marketplaceApi.getMarketplaceRequestForWork.mockResolvedValue(draft())
  projectsApi.getProject.mockResolvedValue(project())
  projectWorksApi.listProjectWorks.mockResolvedValue([{ id: 'w1', workTypeId: 'wt1', roomId: 'room-1' }])
  workCatalogApi.getWorkTypes.mockResolvedValue([{ id: 'wt1', name: 'Паркет' }])
  marketplaceApi.updateMarketplaceRequestDetails.mockImplementation(async (_p, _w, d) => draft(d))
  marketplaceApi.publishMarketplaceRequest.mockResolvedValue(draft({ status: 'open' }))
  projectsApi.updateProject.mockImplementation(async (_id, input) => ({ ...project(input.location) }))
})

describe('useRequestDetails.load', () => {
  it('fills the form from the request and the project, and resolves the title and room', async () => {
    projectsApi.getProject.mockResolvedValue(project({ city: 'Ташкент', district: 'Юнусабадский' }))
    marketplaceApi.getMarketplaceRequestForWork.mockResolvedValue(draft({ description: 'старый текст', materials: 'client', photos: [{ id: 'ph1', url: 'u1' }] }))
    const d = useRequestDetails('p1', 'w1')
    await d.load()
    expect(d.phase.value).toBe('ready')
    expect(d.city.value).toBe('Ташкент')
    expect(d.district.value).toBe('Юнусабадский')
    expect(d.description.value).toBe('старый текст')
    expect(d.materials.value).toBe('client')
    expect(d.photos.value).toEqual([{ id: 'ph1', url: 'u1' }])
    expect(d.workTitle.value).toBe('Паркет')
    expect(d.roomName.value).toBe('Гостиная')
  })

  it('still loads when the work catalog fails (title is optional)', async () => {
    workCatalogApi.getWorkTypes.mockRejectedValue(new Error('down'))
    const d = useRequestDetails('p1', 'w1')
    await d.load()
    expect(d.phase.value).toBe('ready')
    expect(d.workTitle.value).toBeNull()
  })

  it('maps a 404 to not-found', async () => {
    marketplaceApi.getMarketplaceRequestForWork.mockRejectedValue({ status: 404, code: 'marketplace_request_not_found', message: 'нет' })
    const d = useRequestDetails('p1', 'w1')
    await d.load()
    expect(d.phase.value).toBe('not-found')
  })
})

describe('useRequestDetails.publish', () => {
  it('does not call the API while required fields are missing, and starts showing them', async () => {
    const d = useRequestDetails('p1', 'w1')
    await d.load()
    expect(d.showMissing.value).toBe(false)
    expect(await d.publish()).toBeNull()
    expect(d.showMissing.value).toBe(true)
    expect(d.missing.value).toEqual(['city', 'startPreference', 'materials'])
    expect(marketplaceApi.updateMarketplaceRequestDetails).not.toHaveBeenCalled()
    expect(marketplaceApi.publishMarketplaceRequest).not.toHaveBeenCalled()
  })

  it('saves the city to the project, then the details, then publishes', async () => {
    const d = useRequestDetails('p1', 'w1')
    await d.load()
    d.city.value = 'Самарканд'
    d.startPreference.value = 'asap'
    d.materials.value = 'discuss'
    d.description.value = '  стяжка ровная  '
    const published = await d.publish()
    expect(published?.status).toBe('open')
    expect(projectsApi.updateProject).toHaveBeenCalledWith('p1', expect.objectContaining({ name: 'Ремонт дома', location: { city: 'Самарканд', district: '' } }))
    expect(marketplaceApi.updateMarketplaceRequestDetails).toHaveBeenCalledWith('p1', 'w1', { description: 'стяжка ровная', startPreference: 'asap', materials: 'discuss' })
    const order = [
      projectsApi.updateProject.mock.invocationCallOrder[0]!,
      marketplaceApi.updateMarketplaceRequestDetails.mock.invocationCallOrder[0]!,
      marketplaceApi.publishMarketplaceRequest.mock.invocationCallOrder[0]!,
    ]
    expect([...order].sort((a, b) => a - b)).toEqual(order)
  })

  it('does not PUT the project when the city did not change', async () => {
    projectsApi.getProject.mockResolvedValue(project({ city: 'Ташкент', district: '' }))
    const d = useRequestDetails('p1', 'w1')
    await d.load()
    d.startPreference.value = 'flexible'
    d.materials.value = 'client'
    await d.publish()
    expect(projectsApi.updateProject).not.toHaveBeenCalled()
    expect(marketplaceApi.publishMarketplaceRequest).toHaveBeenCalled()
  })

  it('keeps the error and does not publish when saving details fails', async () => {
    projectsApi.getProject.mockResolvedValue(project({ city: 'Ташкент', district: '' }))
    marketplaceApi.updateMarketplaceRequestDetails.mockRejectedValue({ status: 400, code: 'invalid_request', message: 'плохо' })
    const d = useRequestDetails('p1', 'w1')
    await d.load()
    d.startPreference.value = 'asap'
    d.materials.value = 'client'
    expect(await d.publish()).toBeNull()
    expect(d.saveError.value?.message).toBe('плохо')
    expect(marketplaceApi.publishMarketplaceRequest).not.toHaveBeenCalled()
  })
})

describe('useRequestDetails.save', () => {
  it('saves a half-filled draft without the publish checks', async () => {
    const d = useRequestDetails('p1', 'w1')
    await d.load()
    d.description.value = 'черновик'
    expect(await d.save()).toBe(true)
    expect(marketplaceApi.updateMarketplaceRequestDetails).toHaveBeenCalledWith('p1', 'w1', { description: 'черновик', startPreference: null, materials: null })
    expect(projectsApi.updateProject).not.toHaveBeenCalled()
  })

  it('never clears a city the project already has', async () => {
    projectsApi.getProject.mockResolvedValue(project({ city: 'Ташкент', district: '' }))
    const d = useRequestDetails('p1', 'w1')
    await d.load()
    d.city.value = ''
    await d.save()
    expect(projectsApi.updateProject).not.toHaveBeenCalled()
  })
})

describe('useRequestDetails photos', () => {
  it('uploads valid files one by one and reports the rejected ones', async () => {
    let n = 0
    marketplaceApi.uploadMarketplaceRequestPhoto.mockImplementation(async () => ({ id: `ph${++n}`, url: `u${n}` }))
    const d = useRequestDetails('p1', 'w1')
    await d.load()
    await d.addPhotos([file(), file('image/gif'), file('image/jpeg')])
    expect(d.photos.value.map(p => p.id)).toEqual(['ph1', 'ph2'])
    expect(d.photoProblems.value).toEqual(['type'])
    expect(d.uploadingCount.value).toBe(0)
  })

  it('never uploads past 5 photos', async () => {
    marketplaceApi.getMarketplaceRequestForWork.mockResolvedValue(draft({ photos: [1, 2, 3, 4].map(i => ({ id: `e${i}`, url: `e${i}` })) }))
    marketplaceApi.uploadMarketplaceRequestPhoto.mockResolvedValue({ id: 'new', url: 'new' })
    const d = useRequestDetails('p1', 'w1')
    await d.load()
    await d.addPhotos([file(), file(), file()])
    expect(marketplaceApi.uploadMarketplaceRequestPhoto).toHaveBeenCalledTimes(1)
    expect(d.photos.value).toHaveLength(5)
  })

  it('keeps going after one upload fails', async () => {
    marketplaceApi.uploadMarketplaceRequestPhoto
      .mockRejectedValueOnce({ status: 415, code: 'unsupported_media_type', message: 'не то' })
      .mockResolvedValueOnce({ id: 'ok', url: 'ok' })
    const d = useRequestDetails('p1', 'w1')
    await d.load()
    await d.addPhotos([file(), file()])
    expect(d.photos.value.map(p => p.id)).toEqual(['ok'])
    expect(d.photoError.value?.code).toBe('unsupported_media_type')
  })

  it('removes a photo right away and restores it if the delete fails', async () => {
    marketplaceApi.getMarketplaceRequestForWork.mockResolvedValue(draft({ photos: [{ id: 'a', url: 'a' }, { id: 'b', url: 'b' }] }))
    marketplaceApi.deleteMarketplaceRequestPhoto.mockRejectedValueOnce({ status: 500, code: 'internal_error', message: 'x' })
    const d = useRequestDetails('p1', 'w1')
    await d.load()
    await d.removePhoto('a')
    expect(d.photos.value.map(p => p.id)).toEqual(['a', 'b'])
    expect(d.photoError.value).not.toBeNull()
    marketplaceApi.deleteMarketplaceRequestPhoto.mockResolvedValueOnce(undefined)
    await d.removePhoto('a')
    expect(d.photos.value.map(p => p.id)).toEqual(['b'])
  })
})
