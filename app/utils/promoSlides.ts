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
