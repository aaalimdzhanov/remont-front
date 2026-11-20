// Чистая логика раздела пользователей и статистики в админке.
import type { AdminUser } from '~/api/adminTypes'

export const BLOCK_REASON_MAX = 500

export function isValidBlockReason(reason: string): boolean {
  return Array.from(reason.trim()).length <= BLOCK_REASON_MAX
}

export type AdminUserBadge = 'admin' | 'contractor' | 'blocked' | 'noPassword' | 'mustChangePassword'

// Метки строки пользователя, в порядке важности.
export function adminUserBadges(u: AdminUser): AdminUserBadge[] {
  const out: AdminUserBadge[] = []
  if (u.blocked) out.push('blocked')
  if (u.role === 'admin') out.push('admin')
  if (u.contractorId) out.push('contractor')
  if (!u.hasPassword) out.push('noPassword')
  else if (u.passwordChangeRequired) out.push('mustChangePassword')
  return out
}

// Админа backend не блокирует (cannot_block_admin) — кнопку не показываем.
export function canBlockUser(u: AdminUser): boolean {
  return u.role !== 'admin' && !u.blocked
}

export interface PageInfo {
  from: number
  to: number
  hasPrev: boolean
  hasNext: boolean
}

// "1–50 из 132".
export function adminPageInfo(offset: number, count: number, total: number, limit: number): PageInfo {
  return {
    from: count === 0 ? 0 : offset + 1,
    to: offset + count,
    hasPrev: offset > 0,
    hasNext: offset + limit < total,
  }
}

// Столбики графика регистраций: высота в % от максимума (минимум 2% у
// ненулевого дня, чтобы его было видно); подпись — день и месяц.
export function registrationBars(days: { date: string, count: number }[]): { date: string, count: number, height: number, label: string }[] {
  const max = Math.max(0, ...days.map(d => d.count))
  return days.map(d => ({
    date: d.date,
    count: d.count,
    height: max === 0 ? 0 : Math.max(d.count > 0 ? 2 : 0, Math.round((d.count / max) * 100)),
    label: `${d.date.slice(8, 10)}.${d.date.slice(5, 7)}`,
  }))
}

export function sumCounts(m: Record<string, number>): number {
  return Object.values(m).reduce((a, b) => a + b, 0)
}
