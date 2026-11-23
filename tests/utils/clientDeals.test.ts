import { describe, expect, it } from 'vitest'
import type { MarketplaceRequestListItem, Order } from '~/api/types'
import { buildClientDeals, clientDealStage, orderForRequest, pendingOffersCount } from '~/utils/clientDeals'

const request = (id: string, status: MarketplaceRequestListItem['status']): MarketplaceRequestListItem => ({
  id, projectWorkId: 'pw', projectId: 'p', roomId: null, quantity: 10, unit: 'm2', status, createdAt: 'c', updatedAt: 'u',
})
const order = (id: string, requestId: string, status: Order['status'], createdAt = '2026-11-01'): Order => ({
  id, marketplaceOfferId: 'of', marketplaceRequestId: requestId, projectWorkId: 'pw', clientUserId: 'u', contractorId: 'c',
  price: 1, quantity: 1, unit: 'm2', status, createdAt, updatedAt: createdAt, contractor: null, clientPhone: null,
})

describe('clientDealStage', () => {
  it('follows the request until there is an order', () => {
    expect(clientDealStage('draft', null, null)).toBe('draft')
    expect(clientDealStage('open', 0, null)).toBe('searching')
    expect(clientDealStage('open', null, null)).toBe('searching')
    expect(clientDealStage('open', 3, null)).toBe('offers')
    expect(clientDealStage('cancelled', null, null)).toBe('cancelled')
    expect(clientDealStage('closed', null, null)).toBe('closed')
  })

  it('then follows the order', () => {
    expect(clientDealStage('closed', null, { status: 'planned' })).toBe('planned')
    expect(clientDealStage('closed', null, { status: 'completed' })).toBe('completed')
  })
})

describe('orderForRequest', () => {
  it('prefers a live order, otherwise the newest', () => {
    const orders = [order('a', 'r1', 'cancelled', '2026-11-03'), order('b', 'r1', 'in_progress', '2026-11-01'), order('c', 'r2', 'planned')]
    expect(orderForRequest(orders, 'r1')?.id).toBe('b')
    expect(orderForRequest([order('x', 'r1', 'cancelled', '2026-11-01'), order('y', 'r1', 'cancelled', '2026-11-05')], 'r1')?.id).toBe('y')
    expect(orderForRequest(orders, 'r9')).toBeNull()
  })
})

describe('buildClientDeals', () => {
  it('one card per request: stage, active group and link', () => {
    const deals = buildClientDeals(
      [request('d', 'draft'), request('s', 'open'), request('o', 'open'), request('w', 'closed'), request('x', 'cancelled')],
      [order('ord', 'w', 'in_progress')],
      { s: 0, o: 2 },
    )
    expect(deals.map(d => [d.stage, d.active, d.to])).toEqual([
      ['draft', true, '/projects/p/requests/pw'],
      ['searching', true, '/marketplace/requests/s'],
      ['offers', true, '/marketplace/requests/o'],
      ['in_progress', true, '/orders/ord'],
      ['cancelled', false, '/marketplace/requests/x'],
    ])
  })
})

describe('buildClientDeals — new offers', () => {
  it('counts new offers only on open requests and moves those deals to the top', () => {
    const deals = buildClientDeals(
      [request('a', 'open'), request('b', 'open'), request('c', 'closed')],
      [],
      { a: 1, b: 3 },
      { b: 2, c: 5 },
    )
    expect(deals.map(d => [d.request.id, d.newOffersCount])).toEqual([['b', 2], ['a', 0], ['c', 0]])
  })
})

describe('pendingOffersCount', () => {
  it('counts only offers still waiting for an answer', () => {
    expect(pendingOffersCount([{ status: 'pending' }, { status: 'rejected' }, { status: 'pending' }, { status: 'withdrawn' }])).toBe(2)
  })
})
