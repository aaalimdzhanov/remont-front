<script setup lang="ts">
// Промо-слайдер /marketplace — вернулся после калькулятора, с двумя
// условиями:
//  1. он ниже калькулятора и заметно компактнее его (не перебивает главный
//     путь "цена → Найти мастера");
//  2. содержимое зависит от того, кто смотрит (utils/promoSlides.ts):
//     гость/клиент — конструктор (2D-план, 3D, реальный проект), гость ещё
//     и "Вы мастер?"; мастер — только акции для мастеров (у него
//     калькулятора нет, поэтому слайдер у него первый на странице).
// Механика (autoplay/свайп/пауза) — composables/useAutoSlider.ts.
import type { DraftSummary } from '~/utils/builderDraft'
import { useAutoSlider } from '~/composables/useAutoSlider'
import { getPublicSlides, type PublicSlide } from '~/api/slides'
import { isBannerOnly, isExternalPromoLink, promoItems, type PromoAudience, type PromoItem, type PromoSlideId } from '~/utils/promoSlides'

const props = defineProps<{ audience: PromoAudience }>()

const { t, locale } = useI18n()

// Слайды из админки (GET /api/v1/slides) идут первыми, затем встроенные по
// роли. Ошибка загрузки — не ошибка страницы: остаются встроенные.
// Аудитория и язык выбираются здесь (ответ один для всех): смена языка не
// перезапрашивает слайды.
const remoteSlides = ref<PublicSlide[]>([])
const slides = computed<PromoItem[]>(() => promoItems(remoteSlides.value, props.audience, locale.value))
const slider = useAutoSlider(() => slides.value.length)
const { active } = slider

watch(slides, () => slider.clamp())

// Черновик плана — только на клиенте (localStorage).
const draftSummary = ref<DraftSummary | null>(null)
const showStartNewConfirm = ref(false)

onMounted(() => {
  draftSummary.value = loadDraftSummary()
  getPublicSlides().then((items) => {
    remoteSlides.value = items
  }).catch(() => {})
  slider.setReducedMotion(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)
  slider.start()
})
onBeforeUnmount(() => slider.stop())

function handleStartNew() {
  clearDraftStorage()
  showStartNewConfirm.value = false
  navigateTo('/projects/draft')
}

type Visual =
  | { kind: 'plan' }
  // position — object-position для fit:'cover': широкие баннеры обрезаются
  // под карточку, кадр сдвигается так, чтобы главное (мастер, инструменты)
  // оставалось в видимой части.
  | { kind: 'image', src: string, altKey: string, width: number, height: number, fit: 'cover' | 'contain', position?: string }

interface SlideView {
  eyebrowKey: string
  titleKey: string
  textKey: string
  visual: Visual
  gift?: boolean
}

const SLIDE_VIEWS: Record<PromoSlideId, SlideView> = {
  builderPlan: { eyebrowKey: 'promo.builderPlanEyebrow', titleKey: 'promo.builderPlanTitle', textKey: 'promo.builderPlanText', visual: { kind: 'plan' } },
  builder3d: {
    eyebrowKey: 'promo.builder3dEyebrow',
    titleKey: 'promo.builder3dTitle',
    textKey: 'promo.builder3dText',
    visual: { kind: 'image', src: '/banner/banner-3d-preview.jpg', altKey: 'promo.builder3dAlt', width: 1200, height: 800, fit: 'contain' },
  },
  realProject: {
    eyebrowKey: 'promo.realProjectEyebrow',
    titleKey: 'promo.realProjectTitle',
    textKey: 'promo.realProjectText',
    visual: { kind: 'image', src: '/banner/room-preview.jpg', altKey: 'promo.realProjectAlt', width: 1200, height: 675, fit: 'cover' },
  },
  // Превью 1200×400 пережаты из banner-3.png / banner-2.png (оригиналы
  // ~1.7 МБ лежат рядом и не грузятся).
  masterWorkwear: {
    eyebrowKey: 'promo.masterEyebrow',
    titleKey: 'promo.masterWorkwearTitle',
    textKey: 'promo.masterWorkwearText',
    visual: { kind: 'image', src: '/banner/banner-3-preview.jpg', altKey: 'promo.masterWorkwearAlt', width: 1200, height: 400, fit: 'cover', position: '62% 30%' },
    gift: true,
  },
  masterTools: {
    eyebrowKey: 'promo.masterEyebrow',
    titleKey: 'promo.masterToolsTitle',
    textKey: 'promo.masterToolsText',
    visual: { kind: 'image', src: '/banner/banner-2-preview.jpg', altKey: 'promo.masterToolsAlt', width: 1200, height: 400, fit: 'cover', position: '55% 50%' },
    gift: true,
  },
}

function slideName(item: PromoItem): string {
  if (item.kind === 'builtin') return t(SLIDE_VIEWS[item.id].eyebrowKey)
  return item.slide.title?.trim() || t('promo.remoteSlide')
}

// <component :is> не резолвит строку 'NuxtLink' — нужен сам компонент.
const NuxtLinkComponent = resolveComponent('NuxtLink')
function linkAttrs(link: string): Record<string, string> {
  return isExternalPromoLink(link) ? { href: link, target: '_blank', rel: 'noopener noreferrer' } : { to: link }
}

const mastersLink = { path: '/marketplace', query: { tab: 'masters' }, hash: '#marketplace-sections' }
// ?tab=requests явно: без него у гостя и клиента открылся бы калькулятор.
const requestsLink = { path: '/marketplace', query: { tab: 'requests' }, hash: '#marketplace-sections' }

// CTA зависит не только от слайда, но и от того, кто смотрит.
function ctaFor(id: PromoSlideId): { to: string | typeof mastersLink | typeof requestsLink, labelKey: string } {
  switch (id) {
    case 'builderPlan':
      return { to: '/projects/draft', labelKey: draftSummary.value ? 'promo.builderPlanContinueCta' : 'promo.builderPlanCta' }
    case 'builder3d':
      return { to: '/projects/draft', labelKey: 'promo.builder3dCta' }
    case 'realProject':
      return { to: mastersLink, labelKey: 'promo.realProjectCta' }
    case 'masterWorkwear':
    case 'masterTools':
      return props.audience === 'contractor'
        ? { to: requestsLink, labelKey: 'promo.masterContractorCta' }
        : { to: '/marketplace/contractor', labelKey: 'promo.masterGuestCta' }
  }
}
</script>

<template>
  <section
    class="promo"
    :aria-label="t('promo.sliderAriaLabel')"
    aria-roledescription="carousel"
    @mouseenter="slider.pause()"
    @mouseleave="slider.resume()"
    @focusin="slider.pause()"
    @focusout="slider.resume()"
  >
    <div
      class="promo__viewport"
      @touchstart="slider.onTouchStart"
      @touchmove="slider.onTouchMove"
      @touchend="slider.onTouchEnd"
    >
      <div
        class="promo__track"
        :class="{ 'promo__track--instant': slider.reducedMotion.value }"
        :style="{ transform: `translateX(-${active * 100}%)` }"
      >
        <template v-for="(item, index) in slides" :key="item.key">
          <!-- Слайд из админки: картинка (на узких экранах — мобильная, если
               есть), заголовок/подзаголовок и ссылка. Без текста — баннер
               на всю ширину, кликабельный целиком. -->
          <article
            v-if="item.kind === 'remote'"
            class="promo__slide"
            :class="{ 'promo__slide--banner': isBannerOnly(item.slide) }"
            aria-roledescription="slide"
            :aria-label="t('promo.slidePosition', { current: index + 1, total: slides.length })"
            :aria-hidden="index === active ? undefined : 'true'"
            :inert="index !== active"
          >
            <component
              :is="item.slide.linkUrl && isBannerOnly(item.slide) ? (isExternalPromoLink(item.slide.linkUrl) ? 'a' : NuxtLinkComponent) : 'div'"
              v-bind="item.slide.linkUrl && isBannerOnly(item.slide) ? linkAttrs(item.slide.linkUrl) : {}"
              class="promo__visual promo__visual--photo"
            >
              <picture>
                <source v-if="item.slide.mobileImageUrl" media="(max-width: 639px)" :srcset="item.slide.mobileImageUrl">
                <img :src="item.slide.imageUrl" :alt="item.slide.title ?? ''" class="promo__image promo__image--cover" loading="lazy">
              </picture>
            </component>
            <div v-if="!isBannerOnly(item.slide)" class="promo__content">
              <!-- Та же оранжевая надпись над заголовком, что у встроенных
                   слайдов: своего поля под неё у слайда из админки нет. -->
              <p class="promo__eyebrow">
                {{ t('promo.remoteSlide') }}
              </p>
              <h2 v-if="item.slide.title" class="promo__title">
                {{ item.slide.title }}
              </h2>
              <p v-if="item.slide.subtitle" class="promo__text">
                {{ item.slide.subtitle }}
              </p>
              <div v-if="item.slide.linkUrl" class="promo__actions">
                <a v-if="isExternalPromoLink(item.slide.linkUrl)" :href="item.slide.linkUrl" target="_blank" rel="noopener noreferrer" class="btn btn-secondary promo__cta">
                  {{ t('promo.remoteCta') }}
                </a>
                <NuxtLink v-else :to="item.slide.linkUrl" class="btn btn-secondary promo__cta">
                  {{ t('promo.remoteCta') }}
                </NuxtLink>
              </div>
            </div>
          </article>

          <article
            v-else
            class="promo__slide"
            :class="{ 'promo__slide--gift': SLIDE_VIEWS[item.id].gift }"
            aria-roledescription="slide"
            :aria-label="t('promo.slidePosition', { current: index + 1, total: slides.length })"
            :aria-hidden="index === active ? undefined : 'true'"
            :inert="index !== active"
          >
            <div class="promo__visual">
              <PromoPlanPreview v-if="SLIDE_VIEWS[item.id].visual.kind === 'plan'" />
              <img
                v-else
                :src="(SLIDE_VIEWS[item.id].visual as Extract<Visual, { kind: 'image' }>).src"
                :alt="t((SLIDE_VIEWS[item.id].visual as Extract<Visual, { kind: 'image' }>).altKey)"
                :width="(SLIDE_VIEWS[item.id].visual as Extract<Visual, { kind: 'image' }>).width"
                :height="(SLIDE_VIEWS[item.id].visual as Extract<Visual, { kind: 'image' }>).height"
                class="promo__image"
                :class="`promo__image--${(SLIDE_VIEWS[item.id].visual as Extract<Visual, { kind: 'image' }>).fit}`"
                :style="{ objectPosition: (SLIDE_VIEWS[item.id].visual as Extract<Visual, { kind: 'image' }>).position }"
                loading="lazy"
              >
            </div>

            <div class="promo__content">
              <p class="promo__eyebrow">
                <span v-if="SLIDE_VIEWS[item.id].gift" class="promo__gift-badge">{{ t('promo.giftBadge') }}</span>
                {{ t(SLIDE_VIEWS[item.id].eyebrowKey) }}
              </p>
              <h2 class="promo__title">
                {{ t(SLIDE_VIEWS[item.id].titleKey) }}
              </h2>
              <p class="promo__text">
                {{ t(SLIDE_VIEWS[item.id].textKey) }}
              </p>
              <div class="promo__actions">
                <NuxtLink :to="ctaFor(item.id).to" class="btn btn-secondary promo__cta">
                  {{ t(ctaFor(item.id).labelKey) }}
                </NuxtLink>
                <button
                  v-if="item.id === 'builderPlan' && draftSummary"
                  type="button"
                  class="promo__start-new"
                  @click="showStartNewConfirm = true"
                >
                  {{ t('marketplace.startNewPlan') }}
                </button>
              </div>
            </div>
          </article>
        </template>
      </div>
    </div>

    <div v-if="slides.length > 1" class="promo__dots" role="group" :aria-label="t('promo.dotsAriaLabel')">
      <button
        v-for="(item, index) in slides"
        :key="item.key"
        type="button"
        class="promo__dot"
        :class="{ 'promo__dot--active': index === active }"
        :aria-label="t('promo.goToSlide', { name: slideName(item) })"
        :aria-current="index === active ? 'true' : undefined"
        @click="slider.goTo(index)"
      />
    </div>
  </section>

  <UiConfirmDialog
    :open="showStartNewConfirm"
    :title="t('marketplace.startNewPlanTitle')"
    :message="t('marketplace.startNewPlanMessage')"
    :confirm-text="t('marketplace.startNewPlan')"
    :cancel-text="t('common.cancel')"
    @confirm="handleStartNew"
    @cancel="showStartNewConfirm = false"
  />
</template>

<style scoped>
.promo {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.promo__viewport {
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-surface);
  /* Вертикальный скролл страницы — браузеру, горизонтальный свайп — JS. */
  touch-action: pan-y;
}

.promo__track {
  display: flex;
  transition: transform 380ms ease;
}

.promo__track--instant {
  transition: none;
}

/* Компактнее калькулятора: невысокий слайд, визуал сбоку на широком экране. */
.promo__slide {
  flex: 0 0 100%;
  min-width: 0;
  display: grid;
  grid-template-rows: 132px auto;
}

@media (min-width: 640px) {
  .promo__slide {
    grid-template-rows: none;
    grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
    min-height: 168px;
  }
}

.promo__visual {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--space-2);
  background: var(--color-surface-subtle);
}

/* Слайд из админки без текста — баннер на всю ширину слайда. */
.promo__slide--banner {
  display: block;
  aspect-ratio: 16 / 7;
  min-height: 0;
}

@media (max-width: 639px) {
  .promo__slide--banner {
    aspect-ratio: 4 / 3;
  }
}

.promo__slide--banner .promo__visual {
  height: 100%;
}

/* Фото из админки — без внутренних отступов, на всю площадь визуала. */
.promo__visual--photo {
  padding: 0;
}

.promo__image {
  display: block;
  width: 100%;
  height: 100%;
}

.promo__image--contain {
  object-fit: contain;
}

/* Фото на всю площадь визуала, без внутренних отступов. */
.promo__image--cover {
  position: absolute;
  inset: 0;
  object-fit: cover;
}

.promo__content {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: var(--space-1);
  padding: var(--space-4);
  min-width: 0;
}

.promo__eyebrow {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin: 0;
  font-size: var(--font-caption-size);
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--color-primary);
}

.promo__gift-badge {
  padding: 1px var(--space-2);
  border-radius: 999px;
  background: var(--color-primary);
  color: var(--color-surface);
  letter-spacing: 0;
}

.promo__title {
  margin: 0;
  font-size: var(--font-body-lg-size);
  line-height: 1.3;
  font-weight: 700;
  color: var(--color-graphite);
}

.promo__text {
  margin: 0;
  font-size: var(--font-small-size);
  line-height: 1.45;
  color: var(--color-text-secondary);
}

.promo__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
  margin-top: var(--space-2);
}

.promo__cta {
  min-height: 40px;
}

.promo__start-new {
  padding: 0;
  border: none;
  background: none;
  font-family: var(--font-family);
  font-size: var(--font-small-size);
  color: var(--color-text-secondary);
  text-decoration: underline;
  cursor: pointer;
}

.promo__dots {
  align-self: center;
  display: flex;
  gap: var(--space-1);
}

/* Видимая точка маленькая, но зона нажатия — 24px. */
.promo__dot {
  position: relative;
  width: 24px;
  height: 24px;
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;
}

.promo__dot::after {
  content: '';
  position: absolute;
  top: 50%;
  left: 50%;
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: var(--color-border-strong);
  transform: translate(-50%, -50%);
  transition: width var(--transition-fast), background var(--transition-fast);
}

.promo__dot--active::after {
  width: 18px;
  background: var(--color-primary);
}
</style>
