import { beforeEach, describe, expect, it, vi } from 'vitest'

const apiFetchMock = vi.fn()
vi.mock('~/api/client', () => ({
  apiFetch: (...args: unknown[]) => apiFetchMock(...args),
}))

const api = await import('~/api/heroBanner')

const dto = {
  title: { ru: { before: 'Ремонт с', accent: 'понятной ценой', after: '' }, uz: { before: '', accent: 'Narxi tushunarli', after: 'ta’mir' } },
  subtitle: { ru: 'Текст', uz: null },
  points: [{ icon: 'star', text: { ru: 'Мастера', uz: 'Ustalar' } }],
  cta: { ru: 'Рассчитать', uz: 'Hisoblash' },
  image_url: null,
  mobile_image_url: 'm.jpg',
}

beforeEach(() => apiFetchMock.mockReset())

describe('hero banner api (см. remon-back hero_banner_handler.go)', () => {
  it('public GET without auth; null = switched off', async () => {
    apiFetchMock.mockResolvedValueOnce(dto)
    const b = await api.getHeroBanner()
    expect(apiFetchMock).toHaveBeenCalledWith('/api/v1/hero-banner', { auth: false })
    expect(b).toMatchObject({ imageUrl: null, mobileImageUrl: 'm.jpg', subtitle: { ru: 'Текст', uz: null } })
    apiFetchMock.mockResolvedValueOnce(null)
    expect(await api.getHeroBanner()).toBeNull()
  })

  it('admin PUT sends texts, points and is_active', async () => {
    apiFetchMock.mockResolvedValueOnce({ ...dto, is_active: false, updated_at: 'u' })
    const res = await api.updateAdminHeroBanner({ title: dto.title, subtitle: { ru: 'Текст', uz: null }, points: dto.points as never, cta: dto.cta, isActive: false })
    expect(apiFetchMock).toHaveBeenCalledWith('/api/v1/admin/hero-banner', {
      method: 'PUT',
      body: { title: dto.title, subtitle: { ru: 'Текст', uz: null }, points: dto.points, cta: dto.cta, is_active: false },
    })
    expect(res.isActive).toBe(false)
  })

  it('images: multipart PUT and DELETE for both kinds', async () => {
    apiFetchMock.mockResolvedValue({ ...dto, is_active: true, updated_at: 'u' })
    await api.setAdminHeroBannerImage('image', new File(['x'], 'a.webp', { type: 'image/webp' }))
    expect(apiFetchMock.mock.calls[0]![0]).toBe('/api/v1/admin/hero-banner/image')
    expect((apiFetchMock.mock.calls[0]![1].body as FormData).get('file')).toBeInstanceOf(File)
    await api.deleteAdminHeroBannerImage('mobile-image')
    expect(apiFetchMock).toHaveBeenLastCalledWith('/api/v1/admin/hero-banner/mobile-image', { method: 'DELETE' })
  })
})
