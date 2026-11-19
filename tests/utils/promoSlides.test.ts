import { describe, expect, it } from 'vitest'
import { promoAudience, promoSlidesFor } from '~/utils/promoSlides'

describe('promoAudience', () => {
  it('contractor mode wins, then auth decides client vs guest', () => {
    expect(promoAudience({ isAuthenticated: true, isContractor: true })).toBe('contractor')
    expect(promoAudience({ isAuthenticated: true, isContractor: false })).toBe('client')
    expect(promoAudience({ isAuthenticated: false, isContractor: false })).toBe('guest')
  })
})

describe('promoSlidesFor', () => {
  it('masters only see promotions for masters', () => {
    expect(promoSlidesFor('contractor')).toEqual(['masterWorkwear', 'masterTools'])
  })

  it('clients never see promotions for masters', () => {
    const slides = promoSlidesFor('client')
    expect(slides).not.toContain('masterWorkwear')
    expect(slides).not.toContain('masterTools')
    expect(slides[0]).toBe('builderPlan')
  })

  it('guests see the builder first and the "become a master" promo last', () => {
    const slides = promoSlidesFor('guest')
    expect(slides[0]).toBe('builderPlan')
    expect(slides.at(-1)).toBe('masterWorkwear')
    expect(slides).not.toContain('masterTools')
  })

  it('returns a copy', () => {
    promoSlidesFor('guest').push('masterTools')
    expect(promoSlidesFor('guest')).not.toContain('masterTools')
  })
})

describe('admin slides in the promo slider', () => {
  const remote = { id: 's1', imageUrl: 'a.jpg', mobileImageUrl: null, title: 'Акция', subtitle: null, linkUrl: '/marketplace' }

  it('admin slides come first, then the built-in ones for the audience', async () => {
    const { promoItems } = await import('~/utils/promoSlides')
    const items = promoItems([remote], 'contractor')
    expect(items.map(i => i.key)).toEqual(['remote-s1', 'masterWorkwear', 'masterTools'])
    expect(promoItems([], 'guest').every(i => i.kind === 'builtin')).toBe(true)
  })

  it('external links vs site paths; banner-only slides', async () => {
    const { isBannerOnly, isExternalPromoLink } = await import('~/utils/promoSlides')
    expect(isExternalPromoLink('https://example.com')).toBe(true)
    expect(isExternalPromoLink('/marketplace')).toBe(false)
    expect(isBannerOnly({ title: ' ', subtitle: null })).toBe(true)
    expect(isBannerOnly({ title: 'Акция', subtitle: null })).toBe(false)
  })
})
