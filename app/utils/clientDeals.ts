// «Мои заказы» клиента: одна сделка — одна карточка, этап — статусом.
// Сделка = своя заявка (MarketplaceRequestListItem) + отклики мастеров на
// неё + заказ, если отклик уже выбран (Order.marketplaceRequestId). Бэкенд
// отдаёт их тремя отдельными списками — склеиваем здесь, на фронте.
import type { MarketplaceOffer, MarketplaceRequestListItem, Order } from '~/api/types'

export type ClientDealStage =
  | 'draft' // заявка не опубликована
  | 'searching' // опубликована, откликов нет
  | 'offers' // есть отклики — выберите мастера
  | 'planned' // мастер выбран, работа не начата
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'closed' // заявка закрыта, но заказ не нашёлся (не загрузился)

export interface ClientDeal {
  request: MarketplaceRequestListItem
  order: Order | null
  // null — отклики не загружались (не открытая заявка) или загрузка не удалась.
  offersCount: number | null
  // Сколько из них пришло после последнего визита клиента на заявку
  // (api/activity.ts) — для пометки «2 новых отклика».
  newOffersCount: number
  stage: ClientDealStage
  active: boolean
  // Куда ведёт карточка: заказ, если он есть, иначе заявка; черновик —
  // на «Детали заявки», где его дозаполняют и публикуют.
  to: string
}

const ACTIVE_STAGES: ReadonlySet<ClientDealStage> = new Set(['draft', 'searching', 'offers', 'planned', 'in_progress'])

export function clientDealStage(
  requestStatus: MarketplaceRequestListItem['status'],
  offersCount: number | null,
  order: Pick<Order, 'status'> | null,
): ClientDealStage {
  if (order) return order.status
  switch (requestStatus) {
    case 'draft': return 'draft'
    case 'open': return offersCount && offersCount > 0 ? 'offers' : 'searching'
    case 'cancelled': return 'cancelled'
    default: return 'closed'
  }
}

// Заказ сделки: по заявке. Если их несколько (теоретически — после отмены),
// берём неотменённый, иначе самый свежий.
export function orderForRequest(orders: readonly Order[], requestId: string): Order | null {
  const list = orders.filter(o => o.marketplaceRequestId === requestId)
  if (list.length === 0) return null
  const live = list.find(o => o.status !== 'cancelled')
  if (live) return live
  return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]!
}

// Откликов, которые ещё можно выбрать (ожидающих ответа).
export function pendingOffersCount(offers: readonly Pick<MarketplaceOffer, 'status'>[]): number {
  return offers.filter(o => o.status === 'pending').length
}

export function buildClientDeals(
  requests: readonly MarketplaceRequestListItem[],
  orders: readonly Order[],
  offersCountByRequest: Readonly<Record<string, number | undefined>>,
  newOffersByRequest: Readonly<Record<string, number | undefined>> = {},
): ClientDeal[] {
  const deals = requests.map((request) => {
    const order = orderForRequest(orders, request.id)
    const offersCount = offersCountByRequest[request.id] ?? null
    const stage = clientDealStage(request.status, offersCount, order)
    const to = order ? `/orders/${order.id}` : request.status === 'draft' ? requestDetailsPath(request) : `/marketplace/requests/${request.id}`
    const newOffersCount = request.status === 'open' ? (newOffersByRequest[request.id] ?? 0) : 0
    return { request, order, offersCount, newOffersCount, stage, active: ACTIVE_STAGES.has(stage), to }
  })
  // Сделки с новыми откликами — наверх, остальные в прежнем порядке.
  return deals
    .map((deal, index) => ({ deal, index }))
    .sort((a, b) => Number(b.deal.newOffersCount > 0) - Number(a.deal.newOffersCount > 0) || a.index - b.index)
    .map(({ deal }) => deal)
}

// «Детали заявки» черновика (pages/projects/[id]/requests/[workId].vue).
export function requestDetailsPath(request: Pick<MarketplaceRequestListItem, 'projectId' | 'projectWorkId'>): string {
  return `/projects/${request.projectId}/requests/${request.projectWorkId}`
}
