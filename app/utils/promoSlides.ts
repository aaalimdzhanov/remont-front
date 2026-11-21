// Какие слайды промо-слайдера (PromoSlider.vue на /marketplace) видит
// каждый тип посетителя. Слайдер стоит ПОСЛЕ калькулятора и меньше него —
// он не должен перебивать главный путь "цена → Найти мастера". Мастер
// калькулятор не видит, поэтому у него слайдер — первое на странице, и там
// только акции для мастеров.
import type { PublicSlide, SlideAudience } from '~/api/slides'

// Те же значения, что audiences у слайдов из админки (api/slides.ts).
export type PromoAudience = SlideAudience

export type PromoSlideId = 'builderPlan' | 'builder3d' | 'realProject' | 'masterWorkwear' | 'masterTools'

const SLIDES_BY_AUDIENCE: Record<PromoAudience, readonly PromoSlideId[]> = {
  // Гость — чаще всего будущий клиент, поэтому сначала конструктор, а
  // "Вы мастер?" (привлечение новых мастеров) — в конце.
  guest: ['builderPlan', 'builder3d', 'realProject', 'masterWorkwear'],
  client: ['builderPlan', 'builder3d', 'realProject'],
  contractor: ['masterWorkwear', 'masterTools'],
}

export function promoAudience(state: { isAuthenticated: boolean, isContractor: boolean }): PromoAudience {
  if (state.isContractor) return 'contractor'
  return state.isAuthenticated ? 'client' : 'guest'
}

export function promoSlidesFor(audience: PromoAudience): PromoSlideId[] {
  return [...SLIDES_BY_AUDIENCE[audience]]
}

// ---- Слайды из админки (GET /api/v1/slides) вместе со встроенными ----

export interface RemotePromoSlide {
  id: string
  imageUrl: string
  mobileImageUrl: string | null
  title: string | null
  subtitle: string | null
  linkUrl: string | null
}

export type PromoItem =
  | { kind: 'builtin', key: string, id: PromoSlideId }
  | { kind: 'remote', key: string, slide: RemotePromoSlide }

function hasText(value: string | null): value is string {
  return !!value?.trim()
}

// Тексты слайда на языке сайта. Язык выбирается для слайда целиком, а не
// по полю: если на текущем языке нет ни заголовка, ни подзаголовка — берём
// пару на другом языке (лучше русский текст, чем пустой баннер у слайда с
// текстом), чтобы не смешивать узбекский заголовок с русским подзаголовком.
export function localizePromoSlide(slide: PublicSlide, locale: string): RemotePromoSlide {
  const ru = { title: slide.titleRu, subtitle: slide.subtitleRu }
  const uz = { title: slide.titleUz, subtitle: slide.subtitleUz }
  const [primary, fallback] = locale === 'uz' ? [uz, ru] : [ru, uz]
  const chosen = hasText(primary.title) || hasText(primary.subtitle) ? primary : fallback
  return {
    id: slide.id,
    imageUrl: slide.imageUrl,
    mobileImageUrl: slide.mobileImageUrl,
    title: hasText(chosen.title) ? chosen.title : null,
    subtitle: hasText(chosen.subtitle) ? chosen.subtitle : null,
    linkUrl: slide.linkUrl,
  }
}

// Слайды из админки — первыми (это акции, которые админ включил сейчас),
// только те, чья аудитория включает текущего посетителя; затем встроенные
// слайды по роли.
export function promoItems(remote: readonly PublicSlide[], audience: PromoAudience, locale: string): PromoItem[] {
  return [
    ...remote
      .filter(slide => slide.audiences.includes(audience))
      .map(slide => ({ kind: 'remote' as const, key: `remote-${slide.id}`, slide: localizePromoSlide(slide, locale) })),
    ...promoSlidesFor(audience).map(id => ({ kind: 'builtin' as const, key: id, id })),
  ]
}

// Внешняя ссылка (http/https) открывается в новой вкладке; путь сайта —
// обычной навигацией.
export function isExternalPromoLink(link: string): boolean {
  return /^https?:\/\//i.test(link)
}

// Слайд без текста — "чистый баннер": картинка на всю ширину.
export function isBannerOnly(slide: Pick<RemotePromoSlide, 'title' | 'subtitle'>): boolean {
  return !slide.title?.trim() && !slide.subtitle?.trim()
}
