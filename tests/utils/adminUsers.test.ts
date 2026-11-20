import { describe, expect, it } from 'vitest'
import type { AdminUser } from '~/api/adminTypes'
import { adminPageInfo, adminUserBadges, canBlockUser, isValidBlockReason, registrationBars, sumCounts } from '~/utils/adminUsers'

const user = (o: Partial<AdminUser> = {}): AdminUser => ({
  id: 'u', phone: '+998', role: 'user', hasPassword: true, passwordChangeRequired: false, contractorId: null,
  blocked: false, blockedAt: null, blockedReason: null, createdAt: 'c', ...o,
})

describe('admin users helpers', () => {
  it('badges in order of importance', () => {
    expect(adminUserBadges(user())).toEqual([])
    expect(adminUserBadges(user({ blocked: true, contractorId: 'c' }))).toEqual(['blocked', 'contractor'])
    expect(adminUserBadges(user({ role: 'admin', passwordChangeRequired: true }))).toEqual(['admin', 'mustChangePassword'])
    expect(adminUserBadges(user({ hasPassword: false }))).toEqual(['noPassword'])
  })

  it('admins and blocked users have no block button', () => {
    expect(canBlockUser(user())).toBe(true)
    expect(canBlockUser(user({ role: 'admin' }))).toBe(false)
    expect(canBlockUser(user({ blocked: true }))).toBe(false)
  })

  it('reason up to 500 characters', () => {
    expect(isValidBlockReason('я'.repeat(500))).toBe(true)
    expect(isValidBlockReason('я'.repeat(501))).toBe(false)
  })

  it('page info', () => {
    expect(adminPageInfo(0, 50, 132, 50)).toEqual({ from: 1, to: 50, hasPrev: false, hasNext: true })
    expect(adminPageInfo(100, 32, 132, 50)).toEqual({ from: 101, to: 132, hasPrev: true, hasNext: false })
    expect(adminPageInfo(0, 0, 0, 50)).toEqual({ from: 0, to: 0, hasPrev: false, hasNext: false })
  })

  it('registration bars: % of max, tiny days stay visible, zero days stay zero', () => {
    const bars = registrationBars([{ date: '2026-11-19', count: 0 }, { date: '2026-11-20', count: 1 }, { date: '2026-11-21', count: 100 }])
    expect(bars.map(b => b.height)).toEqual([0, 2, 100])
    expect(bars[1]!.label).toBe('20.11')
    expect(registrationBars([{ date: '2026-11-20', count: 0 }])[0]!.height).toBe(0)
  })

  it('sums status counts', () => {
    expect(sumCounts({ open: 2, closed: 3 })).toBe(5)
  })
})
