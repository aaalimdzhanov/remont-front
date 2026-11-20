// Список пользователей в админке: поиск по номеру, фильтр по блокировке,
// постранично (новые сверху). Блокировка/разблокировка заменяют строку в
// списке; ошибка возвращается вызывающему как ApiError.
import { blockAdminUser, getAdminStats, listAdminUsers, unblockAdminUser } from '~/api/adminUsers'
import { isApiError, toApiError } from '~/api/client'
import type { ApiError } from '~/api/types'
import type { AdminStats, AdminUser, AdminUserFilter } from '~/api/adminTypes'

export const ADMIN_USERS_PAGE_SIZE = 50

function asApiError(err: unknown): ApiError {
  return isApiError(err) ? err : toApiError(err)
}

export function useAdminUsers() {
  const filter = useState<AdminUserFilter>('admin-users-filter', () => ({ phone: '', blocked: null, limit: ADMIN_USERS_PAGE_SIZE, offset: 0 }))
  const users = useState<AdminUser[]>('admin-users', () => [])
  const total = useState<number>('admin-users-total', () => 0)
  const loading = useState<boolean>('admin-users-loading', () => false)
  const loadError = useState<ApiError | null>('admin-users-error', () => null)

  // Номер запроса: ответ на старый поиск (человек печатает номер) не
  // перетирает ответ на новый.
  let seq = 0

  async function load(): Promise<void> {
    const id = ++seq
    loading.value = true
    loadError.value = null
    try {
      const page = await listAdminUsers(filter.value)
      if (id !== seq) return
      users.value = page.items
      total.value = page.total
    } catch (err) {
      if (id === seq) loadError.value = asApiError(err)
    } finally {
      if (id === seq) loading.value = false
    }
  }

  // Новый поиск/фильтр — с первой страницы.
  function setFilter(next: Partial<Pick<AdminUserFilter, 'phone' | 'blocked'>>) {
    filter.value = { ...filter.value, ...next, offset: 0 }
    return load()
  }

  function setPage(offset: number) {
    filter.value = { ...filter.value, offset: Math.max(0, offset) }
    return load()
  }

  function replace(user: AdminUser) {
    users.value = users.value.map(u => (u.id === user.id ? user : u))
  }

  async function block(id: string, reason: string): Promise<ApiError | null> {
    try {
      replace(await blockAdminUser(id, reason))
      return null
    } catch (err) {
      return asApiError(err)
    }
  }

  async function unblock(id: string): Promise<ApiError | null> {
    try {
      replace(await unblockAdminUser(id))
      return null
    } catch (err) {
      return asApiError(err)
    }
  }

  return { filter, users, total, loading, loadError, load, setFilter, setPage, block, unblock }
}

// Статистика для обзора — считается backend'ом на каждый запрос.
export function useAdminStats() {
  const stats = useState<AdminStats | null>('admin-stats', () => null)
  const loading = useState<boolean>('admin-stats-loading', () => false)
  const error = useState<ApiError | null>('admin-stats-error', () => null)

  async function load(): Promise<void> {
    loading.value = true
    error.value = null
    try {
      stats.value = await getAdminStats()
    } catch (err) {
      error.value = asApiError(err)
    } finally {
      loading.value = false
    }
  }

  return { stats, loading, error, load }
}
