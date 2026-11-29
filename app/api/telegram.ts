// Telegram-уведомления (backend: application/telegram, migration 015):
// новые заявки — мастерам, новые отклики — клиенту, принятый отклик —
// мастеру. Только авторизованные запросы.
import { apiFetch } from './client'

export interface TelegramStatus {
  // false — на сервере бот не настроен: блок подключения не показываем.
  enabled: boolean
  linked: boolean
  username: string | null
}

export async function getTelegramStatus(): Promise<TelegramStatus> {
  return await apiFetch<TelegramStatus>('/api/v1/me/telegram')
}

// Одноразовая ссылка t.me/<бот>?start=… (действует 15 минут). lang — язык
// сообщений бота, берём текущий язык сайта.
export async function createTelegramLink(lang: string): Promise<string> {
  const dto = await apiFetch<{ url: string }>('/api/v1/me/telegram/link', { method: 'POST', body: { lang } })
  return dto.url
}

export async function unlinkTelegram(): Promise<void> {
  await apiFetch<void>('/api/v1/me/telegram', { method: 'DELETE' })
}
