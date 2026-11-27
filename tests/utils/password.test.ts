import { describe, expect, it } from 'vitest'
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, registrationStepForError, validatePassword } from '~/utils/password'

// Зеркало remon-back internal/domain/password/password.go → Validate.
describe('validatePassword', () => {
  it('accepts a password of exactly the min and max length', () => {
    expect(validatePassword('a'.repeat(PASSWORD_MIN_LENGTH))).toBeNull()
    expect(validatePassword('a'.repeat(PASSWORD_MAX_LENGTH))).toBeNull()
  })

  it('rejects too short / too long', () => {
    expect(validatePassword('')).toBe('tooShort')
    expect(validatePassword('a'.repeat(PASSWORD_MIN_LENGTH - 1))).toBe('tooShort')
    expect(validatePassword('a'.repeat(PASSWORD_MAX_LENGTH + 1))).toBe('tooLong')
  })

  it('counts characters (code points), not UTF-16 units — like Go RuneCountInString', () => {
    // 4 эмодзи = 8 UTF-16 units, но только 4 символа → короче минимума.
    expect(validatePassword('😀😀😀😀')).toBe('tooShort')
    expect(validatePassword('пароль12')).toBeNull()
  })

  it('rejects only-whitespace and control characters, allows inner spaces', () => {
    expect(validatePassword(' '.repeat(10))).toBe('invalid')
    expect(validatePassword('abc\tdefgh')).toBe('invalid')
    expect(validatePassword('abcd\u0000efgh')).toBe('invalid')
    expect(validatePassword('my secret pass')).toBeNull()
  })
})

describe('registrationStepForError', () => {
  it.each([
    'invalid_verification_code',
    'verification_expired',
    'verification_consumed',
    'verification_not_found',
    'verification_attempts_exceeded',
  ])('%s → back to the code step', (code) => {
    expect(registrationStepForError(code)).toBe('code')
  })

  it.each(['invalid_phone', 'user_already_exists', 'terms_not_accepted'])('%s → back to the phone step', (code) => {
    expect(registrationStepForError(code)).toBe('phone')
  })

  it('invalid_password, network/unknown errors stay on the password step', () => {
    expect(registrationStepForError('invalid_password')).toBe('password')
    expect(registrationStepForError('internal_error')).toBe('password')
    expect(registrationStepForError(undefined)).toBe('password')
  })
})
