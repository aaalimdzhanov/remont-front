import { describe, expect, it } from 'vitest'
import type { PublicSlide } from '~/api/slides'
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
  const remote = {
    id: 's1', imageUrl: 'a.jpg', mobileImageUrl: null,
    titleRu: 'Акция', titleUz: null, subtitleRu: null, subtitleUz: null,
    linkUrl: '/marketplace', audiences: ['guest', 'client', 'contractor'],
  } satisfies PublicSlide

  it('admin slides come first, then the built-in ones for the audience', async () => {
    const { promoItems } = await import('~/utils/promoSlides')
    const items = promoItems([remote], 'contractor', 'ru')
    expect(items.map(i => i.key)).toEqual(['remote-s1', 'masterWorkwear', 'masterTools'])
    expect(promoItems([], 'guest', 'ru').every(i => i.kind === 'builtin')).toBe(true)
  })

  it('shows an admin slide only to its audiences', async () => {
    const { promoItems } = await import('~/utils/promoSlides')
    const forMasters = { ...remote, id: 'm', audiences: ['contractor'] } satisfies PublicSlide
    const keys = (a: 'guest' | 'client' | 'contractor') => promoItems([forMasters], a, 'ru').filter(i => i.kind === 'remote').map(i => i.key)
    expect(keys('contractor')).toEqual(['remote-m'])
    expect(keys('guest')).toEqual([])
    expect(keys('client')).toEqual([])
  })

  it('picks the site language for the whole slide, falling back to the other one', async () => {
    const { localizePromoSlide } = await import('~/utils/promoSlides')
    const both = { ...remote, titleUz: 'Aksiya', subtitleRu: 'Скидка', subtitleUz: null } satisfies PublicSlide
    // uz-заголовок есть → весь слайд на uz, русский подзаголовок не подмешивается.
    expect(localizePromoSlide(both, 'uz')).toMatchObject({ title: 'Aksiya', subtitle: null })
    expect(localizePromoSlide(both, 'ru')).toMatchObject({ title: 'Акция', subtitle: 'Скидка' })
    // На uz пусто (пробелы не считаются) → русский текст.
    expect(localizePromoSlide({ ...remote, titleUz: '  ' }, 'uz')).toMatchObject({ title: 'Акция', subtitle: null })
    // Только uz → ru-посетитель видит uz, а не пустой баннер.
    expect(localizePromoSlide({ ...remote, titleRu: null, titleUz: 'Aksiya' }, 'ru').title).toBe('Aksiya')
    // Пусто везде — баннер без текста.
    expect(localizePromoSlide({ ...remote, titleRu: null }, 'uz')).toMatchObject({ title: null, subtitle: null })
  })

  it('external links vs site paths; banner-only slides', async () => {
    const { isBannerOnly, isExternalPromoLink } = await import('~/utils/promoSlides')
    expect(isExternalPromoLink('https://example.com')).toBe(true)
    expect(isExternalPromoLink('/marketplace')).toBe(false)
    expect(isBannerOnly({ title: ' ', subtitle: null })).toBe(true)
    expect(isBannerOnly({ title: 'Акция', subtitle: null })).toBe(false)
  })
})
