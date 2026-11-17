import { describe, expect, it } from 'vitest'
import ru from '../../locales/ru.json'
import uz from '../../locales/uz.json'

// PasswordForm.vue/register.vue не монтируются в тестах (environment: 'node'),
// поэтому полнота перевода шага "придумайте пароль" проверяется на уровне
// locale-файлов — как в contractorServices.test.ts.
const KEYS = [
  'passwordTitle',
  'passwordSubtitle',
  'passwordLabel',
  'passwordConfirmLabel',
  'showPassword',
  'hidePassword',
  'registerSubmit',
  'registering',
  'back',
  'passwordErrors.tooShort',
  'passwordErrors.tooLong',
  'passwordErrors.invalid',
  'passwordErrors.mismatch',
] as const

function lookup(root: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((node, key) => (node as Record<string, unknown> | undefined)?.[key], root)
}

describe('auth password step i18n — RU/UZ completeness', () => {
  it.each(KEYS)('auth.%s is a non-empty string in both ru.json and uz.json', (key) => {
    for (const [lang, messages] of [['ru', ru], ['uz', uz]] as const) {
      const value = lookup(messages.auth, key)
      expect(value, `${lang}.json auth.${key}`).toBeTypeOf('string')
      expect((value as string).length, `${lang}.json auth.${key} is empty`).toBeGreaterThan(0)
    }
  })

  it('{min} placeholder is kept in both languages', () => {
    for (const messages of [ru, uz]) {
      expect(messages.auth.passwordSubtitle).toContain('{min}')
      expect(messages.auth.passwordErrors.tooShort).toContain('{min}')
    }
  })
})
