import { beforeEach, describe, expect, it, vi } from 'vitest'

const apiFetchMock = vi.fn()
vi.mock('~/api/client', () => ({
  apiFetch: (...args: unknown[]) => apiFetchMock(...args),
}))

const api = await import('~/api/adminUsers')

const userDto = {
  id: 'u1', phone: '+998901234567', role: 'user', has_password: true, password_change_required: false,
  is_contractor: true, contractor_id: 'c1', blocked: false, blocked_at: null, blocked_reason: null, created_at: 'c', updated_at: 'u',
}

beforeEach(() => {
  apiFetchMock.mockReset()
})

describe('admin users api (см. remon-back admin_user_handler.go)', () => {
  it('query: digits of the phone, blocked only when set, paging always', () => {
    expect(api.adminUsersQuery({ phone: '+998 90 12', blocked: null, limit: 50, offset: 0 })).toBe('phone=9989012&limit=50&offset=0')
    expect(api.adminUsersQuery({ phone: '', blocked: true, limit: 50, offset: 100 })).toBe('blocked=true&limit=50&offset=100')
  })

  it('lists a page and maps users', async () => {
    apiFetchMock.mockResolvedValueOnce({ items: [userDto], total: 1, limit: 50, offset: 0 })
    const page = await api.listAdminUsers({ phone: '', blocked: false, limit: 50, offset: 0 })
    expect(apiFetchMock).toHaveBeenCalledWith('/api/v1/admin/users?blocked=false&limit=50&offset=0')
    expect(page.items[0]).toMatchObject({ id: 'u1', contractorId: 'c1', hasPassword: true, blocked: false })
    expect(page.total).toBe(1)
  })

  it('block sends the trimmed reason, or an empty body', async () => {
    apiFetchMock.mockResolvedValue({ ...userDto, blocked: true })
    await api.blockAdminUser('u1', '  Спам  ')
    expect(apiFetchMock).toHaveBeenLastCalledWith('/api/v1/admin/users/u1/block', { method: 'POST', body: { reason: 'Спам' } })
    await api.blockAdminUser('u1', '   ')
    expect(apiFetchMock).toHaveBeenLastCalledWith('/api/v1/admin/users/u1/block', { method: 'POST', body: {} })
    await api.unblockAdminUser('u1')
    expect(apiFetchMock).toHaveBeenLastCalledWith('/api/v1/admin/users/u1/unblock', { method: 'POST' })
  })

  it('maps stats', async () => {
    apiFetchMock.mockResolvedValueOnce({
      generated_at: 'g', time_zone: 'Asia/Tashkent',
      users: { total: 10, admins: 1, blocked: 2, new_24h: 1, new_7d: 3, new_30d: 9 },
      contractors: { total: 4, publicly_visible: 3 },
      marketplace: { requests: { open: 2 }, offers: {}, orders: {}, reviews: 5 },
      registrations_by_day: [{ date: '2026-11-20', count: 1 }],
    })
    const s = await api.getAdminStats()
    expect(s.users).toEqual({ total: 10, admins: 1, blocked: 2, new24h: 1, new7d: 3, new30d: 9 })
    expect(s.contractors.publiclyVisible).toBe(3)
    expect(s.marketplace.requests.open).toBe(2)
  })
})
