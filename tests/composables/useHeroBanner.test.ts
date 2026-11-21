import { beforeEach, describe, expect, it, vi } from 'vitest'
import { resetShimState } from '../setup'

const api = { getHeroBanner: vi.fn(), getAdminHeroBanner: vi.fn(), updateAdminHeroBanner: vi.fn(), setAdminHeroBannerImage: vi.fn(), deleteAdminHeroBannerImage: vi.fn() }
vi.mock('~/api/heroBanner', () => api)
vi.mock('~/api/client', () => ({
  isApiError: (v: unknown) => typeof v === 'object' && v !== null && 'code' in v,
  toApiError: (e: unknown) => ({ status: 0, code: 'network_error', message: String(e) }),
}))

const { useHeroBanner } = await import('~/composables/useHeroBanner')
const { useAdminHeroBanner } = await import('~/composables/useAdminHeroBanner')

beforeEach(() => {
  resetShimState()
  for (const fn of Object.values(api)) fn.mockReset()
})

const content = { title: { ru: { before: 'a', accent: '', after: '' }, uz: { before: 'b', accent: '', after: '' } }, subtitle: { ru: null, uz: null }, points: [], cta: { ru: 'c', uz: 'd' }, isActive: true }

describe('useHeroBanner', () => {
  it('visible while loading or on error (built-in content), hidden only when switched off', async () => {
    const h = useHeroBanner()
    expect(h.visible.value).toBe(true)
    api.getHeroBanner.mockRejectedValueOnce(new Error('down'))
    await h.load()
    expect(h.state.value).toBe('error')
    expect(h.visible.value).toBe(true)
    api.getHeroBanner.mockResolvedValueOnce(null)
    await h.load()
    expect(h.visible.value).toBe(false)
  })

  it('loads once per session unless forced', async () => {
    api.getHeroBanner.mockResolvedValue({ cta: { ru: 'x', uz: 'y' } })
    const h = useHeroBanner()
    await h.load()
    await h.load()
    expect(api.getHeroBanner).toHaveBeenCalledTimes(1)
    await h.load(true)
    expect(api.getHeroBanner).toHaveBeenCalledTimes(2)
  })
})

describe('useAdminHeroBanner.save', () => {
  it('texts first, then images; stops at the first error', async () => {
    api.updateAdminHeroBanner.mockResolvedValueOnce({ isActive: true })
    api.setAdminHeroBannerImage.mockRejectedValueOnce({ status: 413, code: 'image_too_large', message: 'x' })
    const a = useAdminHeroBanner()
    const file = { name: 'a' } as File
    const err = await a.save(content, { image: file, removeImage: false, mobile: null, removeMobile: true })
    expect(err?.code).toBe('image_too_large')
    expect(api.deleteAdminHeroBannerImage).not.toHaveBeenCalled()
  })

  it('success refreshes the public banner for the home page', async () => {
    api.updateAdminHeroBanner.mockResolvedValueOnce({ isActive: true })
    api.deleteAdminHeroBannerImage.mockResolvedValueOnce({ isActive: true })
    api.getHeroBanner.mockResolvedValueOnce(null)
    const a = useAdminHeroBanner()
    expect(await a.save(content, { image: null, removeImage: true, mobile: null, removeMobile: false })).toBeNull()
    expect(api.deleteAdminHeroBannerImage).toHaveBeenCalledWith('image')
    await Promise.resolve()
    expect(api.getHeroBanner).toHaveBeenCalled()
  })
})
