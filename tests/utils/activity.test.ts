import { describe, expect, it } from 'vitest'
import { badgeLabel, titleWithCount } from '~/utils/activity'

describe('badgeLabel', () => {
  it('hides zero and caps big numbers', () => {
    expect(badgeLabel(0)).toBeNull()
    expect(badgeLabel(3)).toBe('3')
    expect(badgeLabel(12)).toBe('9+')
  })
})

describe('titleWithCount', () => {
  it('prefixes the count only when there is something new', () => {
    expect(titleWithCount('Мои заказы', 0)).toBe('Мои заказы')
    expect(titleWithCount('Мои заказы', 2)).toBe('(2) Мои заказы')
    expect(titleWithCount('Мои заказы', 150)).toBe('(99+) Мои заказы')
  })
})
