import { describe, expect, it } from 'vitest'
import { fitWithin, jpegFileName, shouldCompress } from '~/utils/imageCompress'

describe('fitWithin', () => {
  it('scales the longest side down to maxSide, keeping proportions', () => {
    expect(fitWithin(4032, 3024, 2048)).toEqual({ width: 2048, height: 1536 })
    expect(fitWithin(3024, 4032, 1024)).toEqual({ width: 768, height: 1024 })
  })

  it('never enlarges a small image', () => {
    expect(fitWithin(800, 600, 2048)).toEqual({ width: 800, height: 600 })
  })
})

describe('shouldCompress', () => {
  it('compresses big photos only', () => {
    expect(shouldCompress({ type: 'image/jpeg', size: 8 * 1024 * 1024 })).toBe(true)
    expect(shouldCompress({ type: 'image/heic', size: 3 * 1024 * 1024 })).toBe(true)
    expect(shouldCompress({ type: 'image/jpeg', size: 300 * 1024 })).toBe(false)
  })

  it('leaves non-photos alone', () => {
    expect(shouldCompress({ type: 'image/gif', size: 8 * 1024 * 1024 })).toBe(false)
    expect(shouldCompress({ type: 'application/pdf', size: 8 * 1024 * 1024 })).toBe(false)
  })
})

describe('jpegFileName', () => {
  it('swaps the extension for .jpg', () => {
    expect(jpegFileName('IMG_1234.HEIC')).toBe('IMG_1234.jpg')
    expect(jpegFileName('photo.png')).toBe('photo.jpg')
    expect(jpegFileName('noext')).toBe('noext.jpg')
  })
})
