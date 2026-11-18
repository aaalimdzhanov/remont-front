import { describe, expect, it } from 'vitest'
import ru from '../../locales/ru.json'
import uz from '../../locales/uz.json'

// RenovationQuickEstimate.vue не монтируется в тестах (environment 'node') —
// полнота перевода проверяется на уровне locale-файлов.
describe('quickEstimate i18n — RU/UZ', () => {
  it('ru and uz have the same non-empty key set', () => {
    expect(Object.keys(uz.quickEstimate).sort()).toEqual(Object.keys(ru.quickEstimate).sort())
    for (const messages of [ru, uz]) {
      for (const [key, value] of Object.entries(messages.quickEstimate)) {
        expect(value, `quickEstimate.${key}`).toBeTypeOf('string')
        expect((value as string).length, `quickEstimate.${key} is empty`).toBeGreaterThan(0)
      }
    }
  })

  it('interpolation placeholders survive translation', () => {
    for (const messages of [ru, uz]) {
      expect(messages.quickEstimate.continuePlan).toContain('{rooms}')
      expect(messages.quickEstimate.perM2).toContain('{range}')
      expect(messages.quickEstimate.roomsCount).toContain('{count}')
    }
  })

  it('ru roomsCount has exactly 3 plural forms (one | few | many)', () => {
    expect(ru.quickEstimate.roomsCount.split('|')).toHaveLength(3)
  })
})

describe('promo slider i18n — RU/UZ', () => {
  it('ru and uz have the same non-empty promo key set', () => {
    expect(Object.keys(uz.promo).sort()).toEqual(Object.keys(ru.promo).sort())
    for (const messages of [ru, uz]) {
      for (const [key, value] of Object.entries(messages.promo)) {
        expect((value as string).length, `promo.${key} is empty`).toBeGreaterThan(0)
      }
    }
  })
})
