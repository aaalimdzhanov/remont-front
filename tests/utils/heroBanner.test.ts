import { describe, expect, it } from 'vitest'
import type { HeroBannerContentInput } from '~/api/adminTypes'
import { DEFAULT_HERO_BANNER, HERO_BANNER_DEFAULT_IMAGE, heroBannerView, normalizeHeroBannerInput, validateHeroBanner } from '~/utils/heroBanner'

const input = (): HeroBannerContentInput => ({
  title: { ru: { before: 'Ремонт с', accent: 'понятной ценой', after: '' }, uz: { before: '', accent: 'Narxi tushunarli', after: 'ta’mir' } },
  subtitle: { ru: 'Текст', uz: 'Matn' },
  points: [{ icon: 'star', text: { ru: 'Мастера', uz: 'Ustalar' } }],
  cta: { ru: 'Рассчитать', uz: 'Hisoblash' },
  isActive: true,
})

describe('hero banner view', () => {
  it('picks the language and falls back to the built-in photo', () => {
    const ru = heroBannerView(DEFAULT_HERO_BANNER, 'ru')
    expect([ru.before, ru.accent, ru.after]).toEqual(['Ремонт с', 'понятной ценой', ''])
    expect(ru.imageUrl).toBe(HERO_BANNER_DEFAULT_IMAGE)
    const uz = heroBannerView({ ...DEFAULT_HERO_BANNER, imageUrl: 'x.jpg', subtitle: null }, 'uz')
    expect([uz.before, uz.accent, uz.after]).toEqual(['', 'Narxi tushunarli', 'ta’mir'])
    expect(uz.subtitle).toBeNull()
    expect(uz.imageUrl).toBe('x.jpg')
    expect(uz.points[0]!.text).toBe('Bir daqiqada narx')
  })

  it('built-in content mirrors the backend seed (migration 010)', () => {
    expect(DEFAULT_HERO_BANNER.points.map(p => p.icon)).toEqual(['calculator', 'cube-3d', 'star'])
    expect(DEFAULT_HERO_BANNER.cta).toEqual({ ru: 'Рассчитать стоимость', uz: 'Narxni hisoblash' })
  })
})

describe('hero banner form (mirror of remon-back domain/herobanner)', () => {
  it('a valid banner has no errors', () => {
    expect(validateHeroBanner(input())).toEqual({})
  })

  it('title: at least one part per language, ≤ 80 characters in total', () => {
    const f = input()
    f.title.uz = { before: ' ', accent: '', after: '' }
    f.title.ru.after = 'я'.repeat(80)
    expect(validateHeroBanner(f)).toMatchObject({ 'title.uz': 'admin.banner.errors.titleRequired', 'title.ru': 'admin.banner.errors.titleLength' })
  })

  it('cta and point texts are required in both languages, ≤ 30', () => {
    const f = input()
    f.cta.uz = ''
    f.points[0]!.text.ru = 'я'.repeat(31)
    expect(validateHeroBanner(f)).toMatchObject({ 'cta.uz': 'admin.validation.required', 'points.0.ru': 'admin.banner.errors.shortLength' })
  })

  it('at most 3 points; subtitle ≤ 200', () => {
    const f = input()
    f.points = Array.from({ length: 4 }, () => ({ icon: 'check' as const, text: { ru: 'a', uz: 'b' } }))
    f.subtitle.ru = 'я'.repeat(201)
    expect(validateHeroBanner(f)).toMatchObject({ points: 'admin.banner.errors.tooManyPoints', 'subtitle.ru': 'admin.banner.errors.subtitleLength' })
  })

  it('normalize trims texts and turns an empty subtitle into null', () => {
    const f = input()
    f.subtitle.uz = '   '
    f.title.ru.before = '  Ремонт с '
    const n = normalizeHeroBannerInput(f)
    expect(n.subtitle.uz).toBeNull()
    expect(n.title.ru.before).toBe('Ремонт с')
  })
})
