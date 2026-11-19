// Какие слайды промо-слайдера (PromoSlider.vue на /marketplace) видит
// каждый тип посетителя. Слайдер стоит ПОСЛЕ калькулятора и меньше него —
// он не должен перебивать главный путь "цена → Найти мастера". Мастер
// калькулятор не видит, поэтому у него слайдер — первое на странице, и там
// только акции для мастеров.
export type PromoAudience = 'guest' | 'client' | 'contractor'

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

// Слайды из админки — первыми (это акции, которые админ включил сейчас),
// затем встроенные слайды по роли. Поля "кому показывать" у слайда из
// админки пока нет — его видят все.
export function promoItems(remote: readonly RemotePromoSlide[], audience: PromoAudience): PromoItem[] {
  return [
    ...remote.map(slide => ({ kind: 'remote' as const, key: `remote-${slide.id}`, slide })),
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
