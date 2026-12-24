import { describe, expect, it } from 'vitest'
import { cleanPhoneInput, fixDuplicatedCountryCode, maskPhone, normalizePhone } from '~/utils/phone'

describe('maskPhone', () => {
  it('masks the middle of a phone number, keeping country code and last digits visible', () => {
    expect(maskPhone('+998901234567')).toBe('+998 ** *** ** 67')
  })

  it('returns short/empty input unchanged rather than throwing', () => {
    expect(maskPhone('')).toBe('')
    expect(maskPhone('+998')).toBe('+998')
  })
})

describe('fixDuplicatedCountryCode / normalizePhone', () => {
  it('collapses the country code added twice by iOS autofill', () => {
    expect(fixDuplicatedCountryCode('+998998909996019')).toBe('+998909996019')
    expect(fixDuplicatedCountryCode('+998+998 90 999 60 19')).toBe('+998909996019')
    expect(normalizePhone('+998 +998 (90) 999-60-19')).toBe('+998909996019')
  })

  it('keeps normal and partial numbers as typed', () => {
    expect(fixDuplicatedCountryCode('+998')).toBe('+998')
    expect(fixDuplicatedCountryCode('+998 90 999')).toBe('+998 90 999')
    expect(normalizePhone(' +998 90 999-60-19 ')).toBe('+998909996019')
  })
})

describe('cleanPhoneInput', () => {
  it('drops letters and stray symbols, keeps formatting', () => {
    expect(cleanPhoneInput('+998 90abc 999-60-19')).toBe('+998 90 999-60-19')
    expect(cleanPhoneInput('+998 (90) 1+2')).toBe('+998 (90) 12')
    expect(cleanPhoneInput('abc')).toBe('')
  })

  it('also collapses the duplicated country code', () => {
    expect(cleanPhoneInput('+998+998909996019')).toBe('+998909996019')
  })
})
