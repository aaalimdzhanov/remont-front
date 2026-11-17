import { describe, expect, it } from 'vitest'
import { russianPluralRule } from '~/utils/i18nPlural'

// Формы: 0 = "комната", 1 = "комнаты", 2 = "комнат".
describe('russianPluralRule (3 forms)', () => {
  it.each([
    [1, 0], [21, 0], [101, 0],
    [2, 1], [3, 1], [4, 1], [22, 1], [34, 1],
    [0, 2], [5, 2], [11, 2], [12, 2], [14, 2], [20, 2], [111, 2], [112, 2],
  ])('%i → form %i', (n, form) => {
    expect(russianPluralRule(n, 3)).toBe(form)
  })

  it('fractions use the "few" form (1,5 комнаты)', () => {
    expect(russianPluralRule(1.5, 3)).toBe(1)
  })

  it('strings with fewer forms keep vue-i18n default behaviour', () => {
    expect(russianPluralRule(1, 2)).toBe(0)
    expect(russianPluralRule(5, 2)).toBe(1)
    expect(russianPluralRule(5, 1)).toBe(0)
  })
})
