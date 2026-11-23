import { describe, expect, it } from 'vitest'
import { getAvailableOrderActions, isTerminalOrderStatus, orderWaitingHintKey, orderContact, orderStatusClass, orderStatusLabel, telHref } from '~/utils/order'

const t = (key: string) => key

describe('orderStatusLabel — all 4 real backend statuses (см. domain/order)', () => {
  it('resolves each status through the status.order.* i18n namespace', () => {
    expect(orderStatusLabel('planned', t)).toBe('status.order.planned')
    expect(orderStatusLabel('in_progress', t)).toBe('status.order.in_progress')
    expect(orderStatusLabel('completed', t)).toBe('status.order.completed')
    expect(orderStatusLabel('cancelled', t)).toBe('status.order.cancelled')
  })
})

describe('orderStatusClass', () => {
  it('returns the raw status for BEM modifier classes', () => {
    expect(orderStatusClass('in_progress')).toBe('in_progress')
  })
})

describe('isTerminalOrderStatus', () => {
  it('completed and cancelled are terminal; planned and in_progress are not', () => {
    expect(isTerminalOrderStatus('completed')).toBe(true)
    expect(isTerminalOrderStatus('cancelled')).toBe(true)
    expect(isTerminalOrderStatus('planned')).toBe(false)
    expect(isTerminalOrderStatus('in_progress')).toBe(false)
  })
})

describe('getAvailableOrderActions — by status and by side (mirrors order.Service)', () => {
  it('planned: the contractor starts or cancels, the client can only cancel', () => {
    expect(getAvailableOrderActions('planned', 'contractor').map(a => [a.action, a.targetStatus])).toEqual([['start', 'in_progress'], ['cancel', 'cancelled']])
    expect(getAvailableOrderActions('planned', 'client').map(a => a.action)).toEqual(['cancel'])
  })

  it('in_progress: the client accepts or cancels, the contractor can only cancel', () => {
    expect(getAvailableOrderActions('in_progress', 'client').map(a => [a.action, a.targetStatus])).toEqual([['complete', 'completed'], ['cancel', 'cancelled']])
    expect(getAvailableOrderActions('in_progress', 'contractor').map(a => a.action)).toEqual(['cancel'])
  })

  it('unknown side: only cancel, never start or complete', () => {
    expect(getAvailableOrderActions('planned', null).map(a => a.action)).toEqual(['cancel'])
    expect(getAvailableOrderActions('in_progress', null).map(a => a.action)).toEqual(['cancel'])
  })

  it('completed / cancelled: no actions (terminal)', () => {
    expect(getAvailableOrderActions('completed', 'client')).toEqual([])
    expect(getAvailableOrderActions('cancelled', 'contractor')).toEqual([])
  })

  it('never offers "planned" as a target status (no reopen path on the backend)', () => {
    const all = [
      ...(['client', 'contractor', null] as const).flatMap(role => [
        ...getAvailableOrderActions('planned', role),
        ...getAvailableOrderActions('in_progress', role),
        ...getAvailableOrderActions('completed', role),
        ...getAvailableOrderActions('cancelled', role),
      ]),
    ]
    for (const a of all) expect(a.targetStatus).not.toBe('planned')
  })

  it('irreversible actions (complete, cancel) carry a confirm title/message i18n key; start does not need one to be meaningful but still has copy', () => {
    const cancelAction = getAvailableOrderActions('planned', 'client').find(a => a.action === 'cancel')!
    expect(cancelAction.confirmTitleKey).toBe('orders.actions.cancel.confirmTitle')
    expect(cancelAction.danger).toBe(true)

    const completeAction = getAvailableOrderActions('in_progress', 'client').find(a => a.action === 'complete')!
    expect(completeAction.confirmTitleKey).toBe('orders.actions.complete.confirmTitle')
    expect(completeAction.danger).toBe(false)
  })
})

describe('orderContact', () => {
  const contractor = { id: 'c', name: 'Азиз', description: null, rating: null, reviewsCount: 0, phone: '+998902220000' }
  const live = { status: 'in_progress' as const, contractor, clientPhone: '+998901110000' }

  it('client sees the master\'s phone, master sees the client\'s', () => {
    expect(orderContact(live, 'client')).toEqual({ party: 'contractor', phone: '+998902220000' })
    expect(orderContact(live, 'contractor')).toEqual({ party: 'client', phone: '+998901110000' })
  })

  it('no block for a cancelled order or an unknown viewer', () => {
    expect(orderContact({ ...live, status: 'cancelled' }, 'client')).toBeNull()
    expect(orderContact(live, null)).toBeNull()
  })

  it('a master without a phone in the profile — block with phone: null (shown as a note)', () => {
    expect(orderContact({ ...live, contractor: { ...contractor, phone: null } }, 'client')).toEqual({ party: 'contractor', phone: null })
  })

  it('telHref keeps only + and digits', () => {
    expect(telHref('+998 90 111-00-00')).toBe('tel:+998901110000')
  })
})

describe('orderWaitingHintKey', () => {
  it('tells the side without the button what it is waiting for', () => {
    expect(orderWaitingHintKey('planned', 'client')).toBe('orders.waiting.contractorStarts')
    expect(orderWaitingHintKey('in_progress', 'contractor')).toBe('orders.waiting.clientAccepts')
  })

  it('is null for the side that has the button, for unknown sides and for finished orders', () => {
    expect(orderWaitingHintKey('planned', 'contractor')).toBeNull()
    expect(orderWaitingHintKey('in_progress', 'client')).toBeNull()
    expect(orderWaitingHintKey('planned', null)).toBeNull()
    expect(orderWaitingHintKey('completed', 'client')).toBeNull()
  })
})
