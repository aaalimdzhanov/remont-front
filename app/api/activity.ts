// «Что нового» для счётчиков в навигации (backend: domain/activity,
// migration 013). Только авторизованные запросы.
import { apiFetch } from './client'

export interface ActivitySummary {
  // Новые отклики на открытые заявки клиента — счётчик «Мои заказы».
  newOffers: number
  // Принятые отклики мастера, которые он ещё не видел — счётчик «Мои работы».
  acceptedOffers: number
}

export interface RequestOfferCounts {
  requestId: string
  pendingOffers: number
  newOffers: number
}

export async function getActivity(): Promise<ActivitySummary> {
  const dto = await apiFetch<{ new_offers: number, accepted_offers: number }>('/api/v1/me/activity')
  return { newOffers: dto.new_offers, acceptedOffers: dto.accepted_offers }
}

// Открытые заявки клиента, у которых есть отклики, ждущие ответа.
export async function listRequestOfferCounts(): Promise<RequestOfferCounts[]> {
  const items = await apiFetch<{ request_id: string, pending_offers: number, new_offers: number }[]>('/api/v1/marketplace/requests/offer-counts')
  return items.map(i => ({ requestId: i.request_id, pendingOffers: i.pending_offers, newOffers: i.new_offers }))
}

// Клиент открыл отклики заявки. Возвращает id откликов, пришедших после
// прошлого визита (при первом — все ждущие ответа): их помечаем «Новый».
// Считает backend — время откликов в API округлено до секунд.
export async function markRequestOffersSeen(requestId: string): Promise<string[]> {
  const dto = await apiFetch<{ new_offer_ids: string[] }>(
    `/api/v1/marketplace-requests/${encodeURIComponent(requestId)}/offers/seen`,
    { method: 'POST' },
  )
  return dto.new_offer_ids
}

// Мастер открыл «Мои работы». Возвращает id принятых откликов, о которых
// он ещё не знал.
export async function markMyOffersSeen(): Promise<string[]> {
  const dto = await apiFetch<{ offer_ids: string[] }>('/api/v1/offers/mine/seen', { method: 'POST' })
  return dto.offer_ids
}
