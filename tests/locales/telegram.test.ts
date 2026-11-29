import { describe, expect, it } from 'vitest'
import ru from '../../locales/ru.json'
import uz from '../../locales/uz.json'

// AppTelegramConnectCard / pages/notifications.vue не монтируются в тестах
// (environment: 'node') — полнота перевода проверяется по locale-файлам.
describe('telegram locale keys', () => {
  it('ru and uz have the same non-empty telegram texts', () => {
    expect(Object.keys(uz.telegram).sort()).toEqual(Object.keys(ru.telegram).sort())
    for (const lang of [ru, uz]) {
      for (const v of Object.values(lang.telegram)) expect(String(v).trim()).not.toBe('')
      expect(lang.navigation.notifications).toBeTruthy()
    }
  })

  it('escapes "@" (vue-i18n linked-message syntax) in linkedAs', () => {
    for (const lang of [ru, uz]) expect(lang.telegram.linkedAs).toContain("{'@'}{username}")
  })
})
