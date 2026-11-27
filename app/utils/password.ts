// Клиентское зеркало password-policy backend'а (remon-back
// internal/domain/password/password.go → Validate). Backend остаётся
// authoritative: эта проверка нужна только чтобы показать понятную
// локализованную ошибку ДО запроса — иначе невалидный пароль всплыл бы
// английским message из 400 invalid_password.
export const PASSWORD_MIN_LENGTH = 8
export const PASSWORD_MAX_LENGTH = 128

export type PasswordIssue = 'tooShort' | 'tooLong' | 'invalid'

// Длина — в символах (code points), как utf8.RuneCountInString на backend,
// а не в UTF-16 code units (.length), иначе эмодзи считались бы за два.
function charCount(value: string): number {
  return Array.from(value).length
}

// Порядок проверок повторяет backend: длина → "только пробелы" →
// управляющие символы (\p{Cc} = unicode.IsControl в Go).
export function validatePassword(value: string): PasswordIssue | null {
  const n = charCount(value)
  if (n < PASSWORD_MIN_LENGTH) return 'tooShort'
  if (n > PASSWORD_MAX_LENGTH) return 'tooLong'
  if (value.trim() === '') return 'invalid'
  if (/\p{Cc}/u.test(value)) return 'invalid'
  return null
}

export type RegistrationStep = 'phone' | 'code' | 'password'

// Отдельного "проверить код" у backend'а нет: SMS-код проверяется вместе с
// паролем в одном POST /auth/register/verify. Поэтому ошибка последнего
// шага может относиться к любому из предыдущих — эта функция говорит, на
// какой шаг вернуть пользователя, чтобы он исправил именно то, что неверно.
const CODE_ERRORS = new Set([
  'invalid_verification_code',
  'verification_expired',
  'verification_consumed',
  'verification_not_found',
  'verification_attempts_exceeded',
])
// terms_not_accepted — галочка согласия стоит на шаге телефона.
const PHONE_ERRORS = new Set(['invalid_phone', 'user_already_exists', 'terms_not_accepted'])

export function registrationStepForError(code: string | undefined): RegistrationStep {
  if (code && CODE_ERRORS.has(code)) return 'code'
  if (code && PHONE_ERRORS.has(code)) return 'phone'
  return 'password'
}
