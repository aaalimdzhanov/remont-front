import { beforeEach, describe, expect, it, vi } from 'vitest'

const apiFetchMock = vi.fn()
vi.mock('~/api/client', () => ({
  apiFetch: (...args: unknown[]) => apiFetchMock(...args),
}))

const api = await import('~/api/adminSlides')

const dto = {
  id: 's1', image_url: 'http://x/a.webp', mobile_image_url: null, title_ru: 'Ремонт', title_uz: 'Ta’mir', subtitle_ru: null, subtitle_uz: null, link_url: '/marketplace', audiences: ['client', 'contractor'],
  sort_order: 0, is_active: true, starts_at: null, ends_at: null, visible_now: true, created_at: 'c', updated_at: 'u',
}
const fields = { titleRu: 'Ремонт', titleUz: null, subtitleRu: null, subtitleUz: 'Chegirma', linkUrl: '/marketplace', audiences: ['guest', 'contractor'] as const, sortOrder: 2, isActive: false, startsAt: '2026-12-01T00:00:00.000Z', endsAt: null }

beforeEach(() => {
  apiFetchMock.mockReset()
  apiFetchMock.mockResolvedValue(dto)
})

describe('admin slides api (см. remon-back slide_handler.go)', () => {
  it('maps a slide', async () => {
    apiFetchMock.mockResolvedValueOnce([dto])
    expect((await api.listAdminSlides())[0]).toMatchObject({ id: 's1', imageUrl: 'http://x/a.webp', titleRu: 'Ремонт', titleUz: 'Ta’mir', linkUrl: '/marketplace', audiences: ['client', 'contractor'], visibleNow: true })
    expect(apiFetchMock).toHaveBeenCalledWith('/api/v1/admin/slides')
  })

  it('creates with multipart: file + only the filled fields', async () => {
    const file = new File(['x'], 'a.webp', { type: 'image/webp' })
    await api.createAdminSlide(file, fields)
    const [path, opts] = apiFetchMock.mock.calls[0]!
    expect(path).toBe('/api/v1/admin/slides')
    expect(opts.method).toBe('POST')
    const form = opts.body as FormData
    expect(form.get('file')).toBeInstanceOf(File)
    expect(form.get('title_ru')).toBe('Ремонт')
    expect(form.has('title_uz')).toBe(false)
    expect(form.has('subtitle_ru')).toBe(false)
    expect(form.get('subtitle_uz')).toBe('Chegirma')
    // Повторяющееся поле, не через запятую.
    expect(form.getAll('audiences')).toEqual(['guest', 'contractor'])
    expect(form.get('sort_order')).toBe('2')
    expect(form.get('is_active')).toBe('false')
    expect(form.get('starts_at')).toBe('2026-12-01T00:00:00.000Z')
    expect(form.has('ends_at')).toBe(false)
  })

  it('updates fields with a full JSON replace (null clears)', async () => {
    await api.updateAdminSlide('s1', fields)
    expect(apiFetchMock).toHaveBeenCalledWith('/api/v1/admin/slides/s1', {
      method: 'PUT',
      body: { title_ru: 'Ремонт', title_uz: null, subtitle_ru: null, subtitle_uz: 'Chegirma', link_url: '/marketplace', audiences: ['guest', 'contractor'], sort_order: 2, is_active: false, starts_at: '2026-12-01T00:00:00.000Z', ends_at: null },
    })
  })

  it('images and delete', async () => {
    const file = new File(['x'], 'm.png', { type: 'image/png' })
    await api.setAdminSlideImage('s1', file)
    expect(apiFetchMock.mock.calls[0]![0]).toBe('/api/v1/admin/slides/s1/image')
    await api.setAdminSlideMobileImage('s1', file)
    expect(apiFetchMock.mock.calls[1]![0]).toBe('/api/v1/admin/slides/s1/mobile-image')
    await api.deleteAdminSlideMobileImage('s1')
    expect(apiFetchMock).toHaveBeenLastCalledWith('/api/v1/admin/slides/s1/mobile-image', { method: 'DELETE' })
    apiFetchMock.mockResolvedValueOnce(undefined)
    await api.deleteAdminSlide('s1')
    expect(apiFetchMock).toHaveBeenLastCalledWith('/api/v1/admin/slides/s1', { method: 'DELETE' })
  })
})

describe('public slides api', () => {
  it('GET /api/v1/slides without auth, mapped to camelCase', async () => {
    const { getPublicSlides } = await import('~/api/slides')
    apiFetchMock.mockResolvedValueOnce([{ id: 's1', image_url: 'a.jpg', mobile_image_url: 'm.jpg', title_ru: 'T', title_uz: null, subtitle_ru: null, subtitle_uz: 'S', link_url: null, audiences: ['guest'] }])
    const items = await getPublicSlides()
    expect(apiFetchMock).toHaveBeenCalledWith('/api/v1/slides', { auth: false, signal: undefined })
    expect(items).toEqual([{ id: 's1', imageUrl: 'a.jpg', mobileImageUrl: 'm.jpg', titleRu: 'T', titleUz: null, subtitleRu: null, subtitleUz: 'S', linkUrl: null, audiences: ['guest'] }])
  })
})
