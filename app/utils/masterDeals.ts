// «Мои работы» мастера: одна карточка на отклик — от «отклик отправлен» до
// «выполнено». Отклик (MarketplaceOffer из GET /offers/mine) + заказ, если
// клиент выбрал этот отклик (Order.marketplaceOfferId). Пара к
// utils/clientDeals.ts у клиента.
import type { MarketplaceOffer, Order } from '~/api/types'

export type MasterDealStage =
  | 'sent' // отклик отправлен, клиент ещё не выбрал
  | 'chosen' // вас выбрали (заказ запланирован или ещё оформляется)
  | 'in_progress'
  | 'completed'
  | 'cancelled' // заказ отменён
  | 'not_chosen' // клиент отклонил отклик
  | 'withdrawn' // вы отозвали отклик

export interface MasterDeal {
  offer: MarketplaceOffer
  order: Order | null
  stage: MasterDealStage
  active: boolean
  // Заказ, если он есть, иначе заявка.
  to: string
}

const ACTIVE_STAGES: ReadonlySet<MasterDealStage> = new Set(['sent', 'chosen', 'in_progress'])

export function masterDealStage(offerStatus: MarketplaceOffer['status'], order: Pick<Order, 'status'> | null): MasterDealStage {
  if (order) return order.status === 'planned' ? 'chosen' : order.status
  switch (offerStatus) {
    case 'pending': return 'sent'
    case 'accepted': return 'chosen'
    case 'rejected': return 'not_chosen'
    default: return 'withdrawn'
  }
}

export function buildMasterDeals(offers: readonly MarketplaceOffer[], orders: readonly Order[]): MasterDeal[] {
  return [...offers]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((offer) => {
      const order = orders.find(o => o.marketplaceOfferId === offer.id) ?? null
      const stage = masterDealStage(offer.status, order)
      return {
        offer,
        order,
        stage,
        active: ACTIVE_STAGES.has(stage),
        to: order ? `/orders/${order.id}` : `/marketplace/requests/${offer.marketplaceRequestId}`,
      }
    })
}
