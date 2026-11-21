import { beforeEach, describe, expect, it, vi } from 'vitest'
import { resetShimState } from '../setup'

const api = {
  listAdminSlides: vi.fn(),
  createAdminSlide: vi.fn(),
  updateAdminSlide: vi.fn(),
  setAdminSlideImage: vi.fn(),
  setAdminSlideMobileImage: vi.fn(),
  deleteAdminSlideMobileImage: vi.fn(),
  deleteAdminSlide: vi.fn(),
}
vi.mock('~/api/adminSlides', () => api)
vi.mock('~/api/client', () => ({
  isApiError: (v: unknown) => typeof v === 'object' && v !== null && 'code' in v,
  toApiError: (e: unknown) => ({ status: 0, code: 'network_error', message: String(e) }),
}))

const { useAdminSlides } = await import('~/composables/useAdminSlides')

function slide(id: string, sortOrder: number, extra: Record<string, unknown> = {}) {
  return { id, sortOrder, imageUrl: `${id}.webp`, mobileImageUrl: null, titleRu: null, titleUz: null, subtitleRu: null, subtitleUz: null, linkUrl: null, audiences: ['guest', 'client', 'contractor'], isActive: true, startsAt: null, endsAt: null, visibleNow: true, updatedAt: 'u', ...extra }
}
const fields = { titleRu: null, titleUz: null, subtitleRu: null, subtitleUz: null, linkUrl: null, audiences: ['guest', 'client', 'contractor'] as ('guest' | 'client' | 'contractor')[], sortOrder: 0, isActive: true, startsAt: null, endsAt: null }
const file = { name: 'a.webp' } as File

beforeEach(() => {
  resetShimState()
  for (const fn of Object.values(api)) fn.mockReset()
})

describe('useAdminSlides', () => {
  it('loads slides in display order', async () => {
    api.listAdminSlides.mockResolvedValueOnce([slide('b', 2), slide('a', 1)])
    const s = useAdminSlides()
    await s.load()
    expect(s.slides.value.map(x => x.id)).toEqual(['a', 'b'])
  })

  it('create uploads the mobile image as a second step', async () => {
    api.createAdminSlide.mockResolvedValueOnce(slide('n', 0))
    api.setAdminSlideMobileImage.mockResolvedValueOnce(slide('n', 0, { mobileImageUrl: 'm.webp' }))
    const s = useAdminSlides()
    expect(await s.create(file, fields, file)).toBeNull()
    expect(api.setAdminSlideMobileImage).toHaveBeenCalledWith('n', file)
    expect(s.slides.value[0]!.mobileImageUrl).toBe('m.webp')
  })

  it('a failed create leaves the list unchanged', async () => {
    api.createAdminSlide.mockRejectedValueOnce({ status: 415, code: 'unsupported_media_type', message: 'x' })
    const s = useAdminSlides()
    expect((await s.create(file, fields, null))?.code).toBe('unsupported_media_type')
    expect(s.slides.value).toEqual([])
  })

  it('save: fields, then new image, then mobile removal; stops at the first error', async () => {
    api.listAdminSlides.mockResolvedValueOnce([slide('a', 0, { mobileImageUrl: 'm.webp' })])
    const s = useAdminSlides()
    await s.load()
    api.updateAdminSlide.mockResolvedValueOnce(slide('a', 0, { titleRu: 'T', mobileImageUrl: 'm.webp' }))
    api.setAdminSlideImage.mockRejectedValueOnce({ status: 413, code: 'image_too_large', message: 'x' })
    const err = await s.save('a', fields, { image: file, mobile: null, removeMobile: true })
    expect(err?.code).toBe('image_too_large')
    expect(api.deleteAdminSlideMobileImage).not.toHaveBeenCalled()
    expect(s.slides.value[0]!.titleRu).toBe('T')
  })

  it('move saves only slides whose order changed', async () => {
    api.listAdminSlides.mockResolvedValueOnce([slide('a', 0), slide('b', 1), slide('c', 2)])
    const s = useAdminSlides()
    await s.load()
    api.updateAdminSlide.mockImplementation(async (id: string, f: { sortOrder: number }) => slide(id, f.sortOrder))
    expect(await s.move('c', -1)).toBeNull()
    expect(api.updateAdminSlide).toHaveBeenCalledTimes(2)
    expect(s.slides.value.map(x => x.id)).toEqual(['a', 'c', 'b'])
  })

  it('remove drops the slide', async () => {
    api.listAdminSlides.mockResolvedValueOnce([slide('a', 0), slide('b', 1)])
    const s = useAdminSlides()
    await s.load()
    api.deleteAdminSlide.mockResolvedValueOnce(undefined)
    expect(await s.remove('a')).toBeNull()
    expect(s.slides.value.map(x => x.id)).toEqual(['b'])
  })
})
