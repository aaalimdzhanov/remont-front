import { describe, expect, it } from 'vitest'
import type { MarketplaceOffer, Order } from '~/api/types'
import { buildMasterDeals, masterDealStage } from '~/utils/masterDeals'

const offer = (id: string, status: MarketplaceOffer['status'], updatedAt = '2026-11-01'): MarketplaceOffer => ({
  id, marketplaceRequestId: `r-${id}`, contractorId: 'c', price: 100, comment: null, status, createdAt: updatedAt, updatedAt,
})
const order = (id: string, offerId: string, status: Order['status']): Order => ({
  id, marketplaceOfferId: offerId, marketplaceRequestId: 'r', projectWorkId: 'pw', clientUserId: 'u', contractorId: 'c',
  price: 1, quantity: 1, unit: 'm2', status, createdAt: 'c', updatedAt: 'u', contractor: null, clientPhone: null,
})

describe('masterDealStage', () => {
  it('follows the offer until there is an order', () => {
    expect(masterDealStage('pending', null)).toBe('sent')
    expect(masterDealStage('accepted', null)).toBe('chosen')
    expect(masterDealStage('rejected', null)).toBe('not_chosen')
    expect(masterDealStage('withdrawn', null)).toBe('withdrawn')
  })

  it('then follows the order (planned = you were chosen)', () => {
    expect(masterDealStage('accepted', { status: 'planned' })).toBe('chosen')
    expect(masterDealStage('accepted', { status: 'in_progress' })).toBe('in_progress')
    expect(masterDealStage('accepted', { status: 'completed' })).toBe('completed')
    expect(masterDealStage('accepted', { status: 'cancelled' })).toBe('cancelled')
  })
})

describe('buildMasterDeals', () => {
  it('newest first; links to the order when there is one, else to the request', () => {
    const deals = buildMasterDeals(
      [offer('a', 'pending', '2026-11-01'), offer('b', 'accepted', '2026-11-05'), offer('c', 'rejected', '2026-11-03')],
      [order('o1', 'b', 'in_progress')],
    )
    expect(deals.map(d => [d.offer.id, d.stage, d.active, d.to])).toEqual([
      ['b', 'in_progress', true, '/orders/o1'],
      ['c', 'not_chosen', false, '/marketplace/requests/r-c'],
      ['a', 'sent', true, '/marketplace/requests/r-a'],
    ])
  })
})
