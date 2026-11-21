// Баннер первого экрана: встроенное содержимое (пока ответ API не пришёл или
// API недоступен — те же тексты, что миграция 010 кладёт в БД), выбор языка
// и проверка формы админки (зеркало remon-back domain/herobanner).
import type { HeroBanner, HeroBannerContentInput, HeroBannerIcon, HeroBannerLang, HeroBannerTitleParts } from '~/api/adminTypes'

export const HERO_BANNER_DEFAULT_IMAGE = '/banner/room-preview.jpg'

export const DEFAULT_HERO_BANNER: HeroBanner = {
  title: {
    ru: { before: 'Ремонт с', accent: 'понятной ценой', after: '' },
    uz: { before: '', accent: 'Narxi tushunarli', after: 'ta’mir' },
  },
  subtitle: {
    ru: 'Узнайте стоимость за минуту, посмотрите план в 2D и 3D и выберите мастера с отзывами.',
    uz: 'Narxni bir daqiqada bilib oling, rejani 2D va 3D da ko‘ring va sharhlari bor ustani tanlang.',
  },
  points: [
    { icon: 'calculator', text: { ru: 'Цена за минуту', uz: 'Bir daqiqada narx' } },
    { icon: 'cube-3d', text: { ru: 'План в 2D и 3D', uz: '2D va 3D reja' } },
    { icon: 'star', text: { ru: 'Мастера с отзывами', uz: 'Sharhli ustalar' } },
  ],
  cta: { ru: 'Рассчитать стоимость', uz: 'Narxni hisoblash' },
  imageUrl: null,
  mobileImageUrl: null,
}

export interface HeroBannerView {
  before: string
  accent: string
  after: string
  subtitle: string | null
  points: { icon: HeroBannerIcon, text: string }[]
  cta: string
  imageUrl: string
  mobileImageUrl: string | null
}

export function heroBannerLang(locale: string): HeroBannerLang {
  return locale === 'uz' ? 'uz' : 'ru'
}

// Что показать на текущем языке.
export function heroBannerView(banner: HeroBanner, locale: string): HeroBannerView {
  const lang = heroBannerLang(locale)
  const title = banner.title[lang]
  return {
    before: title.before,
    accent: title.accent,
    after: title.after,
    subtitle: banner.subtitle?.[lang] ?? null,
    points: banner.points.map(p => ({ icon: p.icon, text: p.text[lang] })),
    cta: banner.cta[lang],
    imageUrl: banner.imageUrl ?? HERO_BANNER_DEFAULT_IMAGE,
    mobileImageUrl: banner.mobileImageUrl,
  }
}

// ---- Форма админки ----

export const HERO_TITLE_MAX = 80
export const HERO_SUBTITLE_MAX = 200
export const HERO_POINT_MAX = 30
export const HERO_CTA_MAX = 30
export const HERO_POINTS_MAX = 3

function chars(s: string): number {
  return Array.from(s.trim()).length
}

function titleLength(t: HeroBannerTitleParts): number {
  return chars(t.before) + chars(t.accent) + chars(t.after)
}

// Поле → i18n-ключ ошибки. Ключи полей: title.ru, subtitle.uz, cta.ru,
// points.0.ru и т.п. — по ним форма показывает ошибку у нужного поля.
export function validateHeroBanner(input: HeroBannerContentInput): Record<string, string> {
  const e: Record<string, string> = {}
  for (const lang of ['ru', 'uz'] as const) {
    const t = input.title[lang]
    if (titleLength(t) === 0) e[`title.${lang}`] = 'admin.banner.errors.titleRequired'
    else if (titleLength(t) > HERO_TITLE_MAX) e[`title.${lang}`] = 'admin.banner.errors.titleLength'
    if (chars(input.subtitle[lang] ?? '') > HERO_SUBTITLE_MAX) e[`subtitle.${lang}`] = 'admin.banner.errors.subtitleLength'
    const cta = chars(input.cta[lang])
    if (cta === 0) e[`cta.${lang}`] = 'admin.validation.required'
    else if (cta > HERO_CTA_MAX) e[`cta.${lang}`] = 'admin.banner.errors.shortLength'
    input.points.forEach((p, i) => {
      const n = chars(p.text[lang])
      if (n === 0) e[`points.${i}.${lang}`] = 'admin.validation.required'
      else if (n > HERO_POINT_MAX) e[`points.${i}.${lang}`] = 'admin.banner.errors.shortLength'
    })
  }
  if (input.points.length > HERO_POINTS_MAX) e.points = 'admin.banner.errors.tooManyPoints'
  return e
}

// Для отправки: обрезанные пробелы, пустой подзаголовок → null.
export function normalizeHeroBannerInput(input: HeroBannerContentInput): HeroBannerContentInput {
  const trimParts = (t: HeroBannerTitleParts) => ({ before: t.before.trim(), accent: t.accent.trim(), after: t.after.trim() })
  const orNull = (s: string | null) => (s && s.trim() ? s.trim() : null)
  return {
    title: { ru: trimParts(input.title.ru), uz: trimParts(input.title.uz) },
    subtitle: { ru: orNull(input.subtitle.ru), uz: orNull(input.subtitle.uz) },
    points: input.points.map(p => ({ icon: p.icon, text: { ru: p.text.ru.trim(), uz: p.text.uz.trim() } })),
    cta: { ru: input.cta.ru.trim(), uz: input.cta.uz.trim() },
    isActive: input.isActive,
  }
}
