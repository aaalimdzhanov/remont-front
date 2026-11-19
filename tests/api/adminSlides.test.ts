import { beforeEach, describe, expect, it, vi } from 'vitest'

const apiFetchMock = vi.fn()
vi.mock('~/api/client', () => ({
  apiFetch: (...args: unknown[]) => apiFetchMock(...args),
}))

const api = await import('~/api/adminSlides')

const dto = {
  id: 's1', image_url: 'http://x/a.webp', mobile_image_url: null, title: 'Ремонт', subtitle: null, link_url: '/marketplace',
  sort_order: 0, is_active: true, starts_at: null, ends_at: null, visible_now: true, created_at: 'c', updated_at: 'u',
}
const fields = { title: 'Ремонт', subtitle: null, linkUrl: '/marketplace', sortOrder: 2, isActive: false, startsAt: '2026-12-01T00:00:00.000Z', endsAt: null }

beforeEach(() => {
  apiFetchMock.mockReset()
  apiFetchMock.mockResolvedValue(dto)
})

describe('admin slides api (см. remon-back slide_handler.go)', () => {
  it('maps a slide', async () => {
    apiFetchMock.mockResolvedValueOnce([dto])
    expect((await api.listAdminSlides())[0]).toMatchObject({ id: 's1', imageUrl: 'http://x/a.webp', linkUrl: '/marketplace', visibleNow: true })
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
    expect(form.get('title')).toBe('Ремонт')
    expect(form.has('subtitle')).toBe(false)
    expect(form.get('sort_order')).toBe('2')
    expect(form.get('is_active')).toBe('false')
    expect(form.get('starts_at')).toBe('2026-12-01T00:00:00.000Z')
    expect(form.has('ends_at')).toBe(false)
  })

  it('updates fields with a full JSON replace (null clears)', async () => {
    await api.updateAdminSlide('s1', fields)
    expect(apiFetchMock).toHaveBeenCalledWith('/api/v1/admin/slides/s1', {
      method: 'PUT',
      body: { title: 'Ремонт', subtitle: null, link_url: '/marketplace', sort_order: 2, is_active: false, starts_at: '2026-12-01T00:00:00.000Z', ends_at: null },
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
    apiFetchMock.mockResolvedValueOnce([{ id: 's1', image_url: 'a.jpg', mobile_image_url: 'm.jpg', title: 'T', subtitle: null, link_url: null }])
    const items = await getPublicSlides()
    expect(apiFetchMock).toHaveBeenCalledWith('/api/v1/slides', { auth: false, signal: undefined })
    expect(items).toEqual([{ id: 's1', imageUrl: 'a.jpg', mobileImageUrl: 'm.jpg', title: 'T', subtitle: null, linkUrl: null }])
  })
})
