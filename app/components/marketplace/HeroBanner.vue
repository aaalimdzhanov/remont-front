<script setup lang="ts">
// Баннер первого экрана для гостя и клиента (/marketplace) по макету:
// слева тёмная панель с заголовком (акцентная часть — оранжевым, с
// росчерком), подзаголовком, до трёх плюсов и кнопкой к калькулятору;
// справа фото интерьера, плавно уходящее в тёмную панель. Калькулятор —
// сразу под баннером, кнопка к нему прокручивает. Мастерам не показывается.
//
// Содержимое задаёт админ (GET /api/v1/hero-banner, useHeroBanner); пока
// ответа нет или API недоступен — встроенное (DEFAULT_HERO_BANNER, те же
// тексты). preview — то же самое в админке: content из формы, язык
// выбирается там, кнопка ничего не делает.
import type { HeroBanner, HeroBannerLang } from '~/api/adminTypes'
import { DEFAULT_HERO_BANNER, heroBannerView } from '~/utils/heroBanner'

const props = defineProps<{
  showMyOffers?: boolean
  content?: HeroBanner | null
  lang?: HeroBannerLang
  preview?: boolean
  // Превью "телефона" в админке: мобильное фото без media-запроса по экрану.
  mobileImage?: boolean
}>()

const { t, locale } = useI18n()
const { banner } = useHeroBanner()

const view = computed(() => heroBannerView(props.content ?? banner.value ?? DEFAULT_HERO_BANNER, props.lang ?? locale.value))

// Калькулятор — вкладка главной: открыть её и прокрутить решает страница
// (pages/marketplace/index.vue openCalculator).
const emit = defineEmits<{ calculate: [] }>()

function scrollToCalculator() {
  if (props.preview) return
  emit('calculate')
}
</script>

<template>
  <section class="hero-banner" :aria-labelledby="preview ? undefined : 'hero-banner-title'">
    <picture>
      <source v-if="view.mobileImageUrl && !mobileImage" media="(max-width: 640px)" :srcset="view.mobileImageUrl">
      <img
        :src="mobileImage && view.mobileImageUrl ? view.mobileImageUrl : view.imageUrl"
        alt=""
        width="1200"
        height="675"
        class="hero-banner__image"
        fetchpriority="high"
      >
    </picture>
    <div class="hero-banner__shade" aria-hidden="true" />

    <div class="hero-banner__content">
      <!-- before + [accent] + after, пробелы — только между непустыми частями. -->
      <component :is="preview ? 'p' : 'h1'" :id="preview ? undefined : 'hero-banner-title'" class="hero-banner__title">
        <template v-if="view.before">
          {{ view.before }}
        </template>
        <template v-if="view.accent">
          {{ view.before ? ' ' : '' }}<span class="hero-banner__accent">{{ view.accent }}<svg class="hero-banner__swoosh" viewBox="0 0 300 12" preserveAspectRatio="none" aria-hidden="true"><path d="M3 9 C 80 3, 200 2, 297 6" /></svg></span>
        </template>
        <template v-if="view.after">
          {{ view.before || view.accent ? ' ' : '' }}{{ view.after }}
        </template>
      </component>
      <p v-if="view.subtitle" class="hero-banner__subtitle">
        {{ view.subtitle }}
      </p>

      <ul v-if="view.points.length" class="hero-banner__points">
        <li v-for="(p, i) in view.points" :key="i">
          <UiIcon :name="p.icon" :size="18" class="hero-banner__point-icon" />
          {{ p.text }}
        </li>
      </ul>

      <div class="hero-banner__actions">
        <button type="button" class="btn btn-primary hero-banner__cta" :tabindex="preview ? -1 : undefined" @click="scrollToCalculator">
          {{ view.cta }}
          <UiIcon name="arrow-right" :size="18" />
        </button>
        <NuxtLink v-if="showMyOffers && !preview" to="/marketplace/offers" class="btn hero-banner__secondary">
          <UiIcon name="coins" :size="16" />
          {{ t('offers.myOffers') }}
        </NuxtLink>
      </div>
    </div>
  </section>
</template>

<style scoped>
.hero-banner {
  --hero-dark: #2b2a29;
  /* Раскладка — по ширине самого баннера (container queries), а не экрана:
     тогда превью "телефона" в админке (узкая рамка) показывает то же, что
     увидит человек на телефоне. */
  container-type: inline-size;
  position: relative;
  overflow: hidden;
  border-radius: var(--radius-card);
  background: var(--hero-dark);
  isolation: isolate;
}

/* Фото — правые ~60%, светлое, без затемнения. */
.hero-banner__image {
  position: absolute;
  top: 0;
  right: 0;
  width: 58%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 50%;
  z-index: -2;
}

/* Тёмная панель слева, плавно уходящая в фото. */
.hero-banner__shade {
  position: absolute;
  inset: 0;
  z-index: -1;
  background: linear-gradient(90deg,
    var(--hero-dark) 0%,
    var(--hero-dark) 44%,
    rgb(43 42 41 / 0.85) 50%,
    rgb(43 42 41 / 0.45) 58%,
    rgb(43 42 41 / 0) 68%);
}

.hero-banner__content {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  max-width: 600px;
  padding: var(--space-6) var(--space-6) var(--space-5);
  color: #fff;
}

.hero-banner__title {
  margin: 0;
  font-size: 34px;
  line-height: 1.15;
  font-weight: 800;
  letter-spacing: -0.02em;
}

.hero-banner__accent {
  position: relative;
  display: inline-block;
  color: var(--color-primary);
  padding-bottom: 4px;
}

.hero-banner__swoosh {
  position: absolute;
  left: 2%;
  right: 0;
  bottom: -4px;
  width: 98%;
  height: 10px;
  overflow: visible;
}

.hero-banner__swoosh path {
  fill: none;
  stroke: var(--color-primary);
  stroke-width: 3;
  stroke-linecap: round;
  vector-effect: non-scaling-stroke;
}

.hero-banner__subtitle {
  margin: 0;
  max-width: 500px;
  font-size: 16px;
  line-height: 1.5;
  color: rgb(255 255 255 / 0.9);
}

.hero-banner__points {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.hero-banner__points li {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  padding: 6px var(--space-3);
  border-radius: 10px;
  background: rgb(255 255 255 / 0.08);
  border: 1px solid rgb(255 255 255 / 0.06);
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
}

.hero-banner__point-icon {
  color: var(--color-primary);
}

.hero-banner__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin-top: var(--space-1);
}

.hero-banner__cta {
  min-height: 44px;
  padding: 0 var(--space-5);
  border-radius: 12px;
  font-size: 15px;
  font-weight: 700;
  gap: var(--space-2);
}

.hero-banner__secondary {
  min-height: 44px;
  border-radius: 12px;
  color: #fff;
  border: 1px solid rgb(255 255 255 / 0.4);
  background: rgb(255 255 255 / 0.08);
}

.hero-banner__secondary:hover {
  background: rgb(255 255 255 / 0.16);
}

/* Планшет: панель шире, фото уже. */
@container (max-width: 860px) {
  .hero-banner__image {
    width: 55%;
  }

  .hero-banner__shade {
    background: linear-gradient(90deg,
      var(--hero-dark) 0%,
      var(--hero-dark) 48%,
      rgb(43 42 41 / 0.7) 58%,
      rgb(43 42 41 / 0.2) 75%);
  }

  .hero-banner__title {
    font-size: 28px;
  }
}

/* Телефон: фото сверху, тёмная панель с текстом под ним. */
@container (max-width: 600px) {
  .hero-banner__image {
    width: 100%;
    height: 150px;
    object-position: 50% 60%;
  }

  .hero-banner__shade {
    background: linear-gradient(180deg,
      rgb(43 42 41 / 0) 0,
      rgb(43 42 41 / 0) 80px,
      var(--hero-dark) 150px);
  }

  .hero-banner__content {
    padding: 112px var(--space-4) var(--space-4);
    gap: var(--space-2);
  }

  .hero-banner__title {
    font-size: 24px;
  }

  .hero-banner__subtitle {
    font-size: 14px;
  }

  .hero-banner__points li {
    padding: 5px var(--space-2);
    font-size: 12px;
  }

  .hero-banner__cta,
  .hero-banner__secondary {
    flex: 1 1 auto;
    justify-content: center;
  }

  .hero-banner__cta {
    min-height: 44px;
    font-size: 15px;
  }
}
</style>
