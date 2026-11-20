// Пользователи и статистика в админке (см. remon-back
// internal/delivery/handler/admin_user_handler.go). Блокировка сразу
// отзывает все сессии пользователя; его профиль мастера и заявки пропадают
// из публичных страниц (ничего не удаляется). Админа заблокировать нельзя
// (409 cannot_block_admin).
import { apiFetch } from './client'
import type { AdminStats, AdminStatsDto, AdminUser, AdminUserDto, AdminUserFilter, AdminUserPage, AdminUserPageDto } from './adminTypes'

const BASE = '/api/v1/admin'

export function toAdminUser(dto: AdminUserDto): AdminUser {
  return {
    id: dto.id,
    phone: dto.phone,
    role: dto.role,
    hasPassword: dto.has_password,
    passwordChangeRequired: dto.password_change_required,
    contractorId: dto.contractor_id,
    blocked: dto.blocked,
    blockedAt: dto.blocked_at,
    blockedReason: dto.blocked_reason,
    createdAt: dto.created_at,
  }
}

// Только заданные параметры: пустой поиск и "все" не отправляются.
export function adminUsersQuery(f: AdminUserFilter): string {
  const q = new URLSearchParams()
  const phone = f.phone.replace(/[^\d]/g, '')
  if (phone) q.set('phone', phone)
  if (f.blocked !== null) q.set('blocked', String(f.blocked))
  q.set('limit', String(f.limit))
  q.set('offset', String(f.offset))
  return q.toString()
}

export async function listAdminUsers(f: AdminUserFilter): Promise<AdminUserPage> {
  const dto = await apiFetch<AdminUserPageDto>(`${BASE}/users?${adminUsersQuery(f)}`)
  return { items: dto.items.map(toAdminUser), total: dto.total, limit: dto.limit, offset: dto.offset }
}

// Пустая/пробельная причина не отправляется (поле необязательное).
export async function blockAdminUser(id: string, reason: string): Promise<AdminUser> {
  const trimmed = reason.trim()
  return toAdminUser(await apiFetch<AdminUserDto>(`${BASE}/users/${id}/block`, {
    method: 'POST',
    body: trimmed ? { reason: trimmed } : {},
  }))
}

export async function unblockAdminUser(id: string): Promise<AdminUser> {
  return toAdminUser(await apiFetch<AdminUserDto>(`${BASE}/users/${id}/unblock`, { method: 'POST' }))
}

export async function getAdminStats(): Promise<AdminStats> {
  const dto = await apiFetch<AdminStatsDto>(`${BASE}/stats`)
  return {
    generatedAt: dto.generated_at,
    timeZone: dto.time_zone,
    users: {
      total: dto.users.total,
      admins: dto.users.admins,
      blocked: dto.users.blocked,
      new24h: dto.users.new_24h,
      new7d: dto.users.new_7d,
      new30d: dto.users.new_30d,
    },
    contractors: { total: dto.contractors.total, publiclyVisible: dto.contractors.publicly_visible },
    marketplace: dto.marketplace,
    registrationsByDay: dto.registrations_by_day,
  }
}
