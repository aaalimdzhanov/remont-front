<script setup lang="ts">
// /admin/banner — баннер первого экрана главной: заголовок из трёх частей
// (выделенная — оранжевым с росчерком), подзаголовок, до 3 плюсов с
// иконками, текст кнопки — на русском и узбекском; фото для компьютера и
// для телефона; "показывать". Внизу — живое превью на выбранном языке.
// Сохраняется целиком кнопкой "Сохранить".
import type { AdminHeroBanner, HeroBanner, HeroBannerContentInput, HeroBannerIcon, HeroBannerLang } from '~/api/adminTypes'
import { HERO_BANNER_ICONS } from '~/api/adminTypes'
import type { ApiError } from '~/api/types'
import { adminErrorText } from '~/utils/adminCatalog'
import {
  HERO_BANNER_DEFAULT_IMAGE,
  HERO_CTA_MAX,
  HERO_POINT_MAX,
  HERO_POINTS_MAX,
  HERO_SUBTITLE_MAX,
  HERO_TITLE_MAX,
  normalizeHeroBannerInput,
  validateHeroBanner,
} from '~/utils/heroBanner'

definePageMeta({ middleware: 'admin', layout: 'admin' })

const { t, locale } = useI18n()
useHead({ title: computed(() => t('admin.nav.banner')) })

const { banner, loading, loadError, load, save } = useAdminHeroBanner()

const lang = ref<HeroBannerLang>(locale.value === 'uz' ? 'uz' : 'ru')
const LANGS: HeroBannerLang[] = ['ru', 'uz']

// Форма — копия баннера; "Отменить изменения" возвращает к сохранённому.
function toForm(b: AdminHeroBanner): HeroBannerContentInput {
  return {
    title: { ru: { ...b.title.ru }, uz: { ...b.title.uz } },
    subtitle: { ru: b.subtitle?.ru ?? '', uz: b.subtitle?.uz ?? '' },
    points: b.points.map(p => ({ icon: p.icon, text: { ...p.text } })),
    cta: { ...b.cta },
    isActive: b.isActive,
  }
}
const form = ref<HeroBannerContentInput | null>(null)
const image = ref<File | null>(null)
const mobile = ref<File | null>(null)
const removeImage = ref(false)
const removeMobile = ref(false)

function resetForm() {
  if (!banner.value) return
  form.value = toForm(banner.value)
  image.value = null
  mobile.value = null
  removeImage.value = false
  removeMobile.value = false
  errors.value = {}
  saveError.value = null
}

onMounted(async () => {
  await load()
  resetForm()
})

const dirty = computed(() => {
  if (!banner.value || !form.value) return false
  return JSON.stringify(normalizeHeroBannerInput(form.value)) !== JSON.stringify(normalizeHeroBannerInput(toForm(banner.value)))
    || !!image.value || !!mobile.value || removeImage.value || removeMobile.value
})

// ---- Плюсы ----
function addPoint() {
  if (!form.value || form.value.points.length >= HERO_POINTS_MAX) return
  form.value.points.push({ icon: 'check', text: { ru: '', uz: '' } })
}
function removePoint(i: number) {
  form.value?.points.splice(i, 1)
}
function movePoint(i: number, delta: -1 | 1) {
  const points = form.value?.points
  if (!points) return
  const j = i + delta
  if (j < 0 || j >= points.length) return
  ;[points[i], points[j]] = [points[j]!, points[i]!]
}

// ---- Превью ----
// Выбранные, но ещё не загруженные фото показываем сразу.
const imagePreview = ref<string | null>(null)
const mobilePreview = ref<string | null>(null)
function objectUrl(target: typeof imagePreview, file: File | null) {
  if (target.value) URL.revokeObjectURL(target.value)
  target.value = file ? URL.createObjectURL(file) : null
}
watch(image, f => objectUrl(imagePreview, f))
watch(mobile, f => objectUrl(mobilePreview, f))
onBeforeUnmount(() => {
  objectUrl(imagePreview, null)
  objectUrl(mobilePreview, null)
})

const preview = computed<HeroBanner | null>(() => {
  if (!form.value || !banner.value) return null
  const n = normalizeHeroBannerInput(form.value)
  return {
    title: n.title,
    subtitle: n.subtitle,
    points: n.points,
    cta: n.cta,
    imageUrl: imagePreview.value ?? (removeImage.value ? null : banner.value.imageUrl),
    mobileImageUrl: mobilePreview.value ?? (removeMobile.value ? null : banner.value.mobileImageUrl),
  }
})
const previewMobile = ref(false)

// ---- Сохранение ----
const errors = ref<Record<string, string>>({})
const saving = ref(false)
const saveError = ref<ApiError | null>(null)
const saved = ref(false)

// Ошибки на другом языке — точка на его вкладке.
const langHasError = (l: HeroBannerLang) => Object.keys(errors.value).some(k => k.endsWith(`.${l}`))
const err = (key: string) => !!errors.value[key]

async function submit() {
  if (!form.value) return
  errors.value = validateHeroBanner(form.value)
  if (Object.keys(errors.value).length > 0) {
    if (!langHasError(lang.value)) lang.value = lang.value === 'ru' ? 'uz' : 'ru'
    return
  }
  saving.value = true
  saveError.value = await save(normalizeHeroBannerInput(form.value), {
    image: image.value,
    removeImage: removeImage.value,
    mobile: mobile.value,
    removeMobile: removeMobile.value,
  })
  saving.value = false
  if (!saveError.value) {
    resetForm()
    saved.value = true
    setTimeout(() => { saved.value = false }, 2500)
  }
}

const saveErrorText = computed(() => {
  if (!saveError.value) return null
  const text = adminErrorText(saveError.value)
  return [text.key ? t(text.key) : '', text.detail].filter(Boolean).join(' ')
})

function iconLabel(icon: HeroBannerIcon) {
  return t(`admin.banner.icons.${icon.replace('-', '')}`)
}

const titleLength = computed(() => {
  const p = form.value?.title[lang.value]
  return p ? Array.from(`${p.before}${p.accent}${p.after}`.replace(/\s+/g, ' ').trim()).length : 0
})
</script>

<template>
  <div>
    <div class="admin-page__head">
      <div>
        <h1 class="text-h1 admin-page__title">
          {{ t('admin.nav.banner') }}
        </h1>
        <p class="admin-page__lead text-small">
          {{ t('admin.banner.lead') }}
        </p>
      </div>
    </div>

    <div v-if="loadError" class="admin-state">
      <p>{{ loadError.message }}</p>
      <button type="button" class="btn btn-secondary" @click="load().then(resetForm)">
        {{ t('common.retry') }}
      </button>
    </div>
    <p v-else-if="loading || !form" class="admin-state">
      {{ t('common.loading') }}
    </p>

    <template v-else>
      <form class="banner-form" novalidate @submit.prevent="submit">
        <div class="banner-form__card">
          <label class="admin-check banner-form__active">
            <input v-model="form.isActive" type="checkbox">
            <span>
              <strong>{{ t('admin.banner.active') }}</strong>
              <span class="admin-sub">{{ t('admin.banner.activeHint') }}</span>
            </span>
          </label>
        </div>

        <div class="banner-form__card">
          <div class="banner-form__langs" role="tablist" :aria-label="t('admin.banner.language')">
            <button
              v-for="l in LANGS"
              :key="l"
              type="button"
              role="tab"
              class="banner-form__lang"
              :class="{ 'banner-form__lang--active': lang === l }"
              :aria-selected="lang === l"
              @click="lang = l"
            >
              {{ t(`admin.banner.lang.${l}`) }}
              <span v-if="langHasError(l)" class="banner-form__lang-dot" :aria-label="t('admin.banner.hasErrors')" />
            </button>
          </div>

          <fieldset class="banner-form__group">
            <legend class="field__label">
              {{ t('admin.banner.title') }}
              <span class="admin-sub">{{ titleLength }} / {{ HERO_TITLE_MAX }}</span>
            </legend>
            <div class="banner-form__title-row">
              <label class="field">
                <span class="admin-sub">{{ t('admin.banner.titleBefore') }}</span>
                <input v-model="form.title[lang].before" class="input" autocomplete="off">
              </label>
              <label class="field">
                <span class="admin-sub banner-form__accent-label">{{ t('admin.banner.titleAccent') }}</span>
                <input v-model="form.title[lang].accent" class="input banner-form__accent-input" autocomplete="off">
              </label>
              <label class="field">
                <span class="admin-sub">{{ t('admin.banner.titleAfter') }}</span>
                <input v-model="form.title[lang].after" class="input" autocomplete="off">
              </label>
            </div>
            <span v-if="err(`title.${lang}`)" class="field__error">{{ t(errors[`title.${lang}`]!, { max: HERO_TITLE_MAX }) }}</span>
            <span v-else class="admin-form__hint">{{ t('admin.banner.titleHint') }}</span>
          </fieldset>

          <label class="field">
            <span class="field__label">{{ t('admin.banner.subtitle') }}</span>
            <textarea v-model="form.subtitle[lang]" class="input" rows="2" :maxlength="HERO_SUBTITLE_MAX + 20" />
            <span v-if="err(`subtitle.${lang}`)" class="field__error">{{ t(errors[`subtitle.${lang}`]!, { max: HERO_SUBTITLE_MAX }) }}</span>
            <span v-else class="admin-form__hint">{{ t('admin.banner.subtitleHint') }}</span>
          </label>

          <fieldset class="banner-form__group">
            <legend class="field__label">
              {{ t('admin.banner.points') }}
              <span class="admin-sub">{{ form.points.length }} / {{ HERO_POINTS_MAX }}</span>
            </legend>
            <div v-for="(p, i) in form.points" :key="i" class="banner-form__point">
              <select v-model="p.icon" class="input banner-form__icon-select" :aria-label="t('admin.banner.icon')">
                <option v-for="icon in HERO_BANNER_ICONS" :key="icon" :value="icon">
                  {{ iconLabel(icon) }}
                </option>
              </select>
              <span class="banner-form__icon-preview" aria-hidden="true"><UiIcon :name="p.icon" :size="18" /></span>
              <input v-model="p.text[lang]" class="input banner-form__point-text" autocomplete="off" :aria-label="t('admin.banner.pointText')" :maxlength="HERO_POINT_MAX + 10">
              <div class="banner-form__point-actions">
                <button type="button" class="btn btn-ghost btn-sm" :disabled="i === 0" :aria-label="t('admin.slides.moveUp')" @click="movePoint(i, -1)">
                  ↑
                </button>
                <button type="button" class="btn btn-ghost btn-sm" :disabled="i === form.points.length - 1" :aria-label="t('admin.slides.moveDown')" @click="movePoint(i, 1)">
                  ↓
                </button>
                <button type="button" class="btn btn-ghost btn-sm" :aria-label="t('common.delete')" @click="removePoint(i)">
                  <UiIcon name="trash" :size="14" />
                </button>
              </div>
              <span v-if="err(`points.${i}.${lang}`)" class="field__error banner-form__point-error">{{ t(errors[`points.${i}.${lang}`]!, { max: HERO_POINT_MAX }) }}</span>
            </div>
            <button v-if="form.points.length < HERO_POINTS_MAX" type="button" class="btn btn-ghost btn-sm banner-form__add" @click="addPoint">
              <UiIcon name="plus" :size="14" />
              {{ t('admin.banner.addPoint') }}
            </button>
          </fieldset>

          <label class="field">
            <span class="field__label">{{ t('admin.banner.cta') }}</span>
            <input v-model="form.cta[lang]" class="input" autocomplete="off" :maxlength="HERO_CTA_MAX + 10">
            <span v-if="err(`cta.${lang}`)" class="field__error">{{ t(errors[`cta.${lang}`]!, { max: HERO_CTA_MAX }) }}</span>
            <span v-else class="admin-form__hint">{{ t('admin.banner.ctaHint') }}</span>
          </label>
        </div>

        <div class="banner-form__card banner-form__images">
          <AdminImagePicker
            v-model:file="image"
            v-model:removed="removeImage"
            :label="t('admin.banner.image')"
            :hint="t('admin.banner.imageHint')"
            :current-url="banner?.imageUrl ?? HERO_BANNER_DEFAULT_IMAGE"
            :removable="!!banner?.imageUrl"
          />
          <AdminImagePicker
            v-model:file="mobile"
            v-model:removed="removeMobile"
            :label="t('admin.banner.mobileImage')"
            :hint="t('admin.banner.mobileImageHint')"
            :current-url="banner?.mobileImageUrl ?? null"
            aspect="16 / 9"
            compact
            removable
          />
        </div>

        <div class="banner-form__bar">
          <p v-if="saveErrorText" class="field__error banner-form__save-error" role="alert">
            {{ saveErrorText }}
          </p>
          <span v-else-if="saved" class="admin-badge admin-badge--success">{{ t('admin.banner.saved') }}</span>
          <span v-else-if="dirty" class="admin-sub">{{ t('admin.banner.unsaved') }}</span>
          <div class="banner-form__bar-buttons">
            <button type="button" class="btn btn-ghost" :disabled="!dirty || saving" @click="resetForm">
              {{ t('admin.banner.reset') }}
            </button>
            <button type="submit" class="btn btn-primary" :disabled="!dirty || saving">
              {{ saving ? t('common.saving') : t('common.save') }}
            </button>
          </div>
        </div>
      </form>

      <section class="banner-preview" :aria-label="t('admin.banner.preview')">
        <div class="banner-preview__head">
          <h2 class="text-h3">
            {{ t('admin.banner.preview') }} · {{ t(`admin.banner.lang.${lang}`) }}
          </h2>
          <div class="banner-preview__modes">
            <button type="button" class="banner-form__lang" :class="{ 'banner-form__lang--active': !previewMobile }" @click="previewMobile = false">
              {{ t('admin.banner.previewDesktop') }}
            </button>
            <button type="button" class="banner-form__lang" :class="{ 'banner-form__lang--active': previewMobile }" @click="previewMobile = true">
              {{ t('admin.banner.previewMobile') }}
            </button>
          </div>
        </div>
        <p v-if="!form.isActive" class="admin-banner text-small">
          {{ t('admin.banner.inactiveNote') }}
        </p>
        <!-- Баннер раскладывается по ширине своего блока, поэтому узкая
             рамка показывает настоящую мобильную раскладку. -->
        <div class="banner-preview__frame" :class="{ 'banner-preview__frame--mobile': previewMobile }">
          <MarketplaceHeroBanner v-if="preview" :content="preview" :lang="lang" :mobile-image="previewMobile" preview />
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.banner-form {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.banner-form__card {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  padding: var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
  background: var(--color-surface);
}

.banner-form__active {
  align-items: flex-start;
}

.banner-form__active > span {
  display: flex;
  flex-direction: column;
}

.banner-form__langs,
.banner-preview__modes {
  display: inline-flex;
  align-self: flex-start;
  padding: 3px;
  gap: 3px;
  border-radius: var(--radius-input);
  background: var(--color-surface-subtle);
}

.banner-form__lang {
  position: relative;
  padding: var(--space-1) var(--space-4);
  min-height: 34px;
  border: none;
  border-radius: calc(var(--radius-input) - 2px);
  background: transparent;
  font: inherit;
  font-size: var(--font-small-size);
  font-weight: 500;
  color: var(--color-text-secondary);
  cursor: pointer;
}

.banner-form__lang--active {
  background: var(--color-surface);
  color: var(--color-primary-hover);
  font-weight: 600;
  box-shadow: 0 1px 3px rgb(0 0 0 / 0.12);
}

.banner-form__lang-dot {
  position: absolute;
  top: 5px;
  right: 5px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--color-error);
}

.banner-form__group {
  border: none;
  margin: 0;
  padding: 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.banner-form__group legend {
  display: flex;
  gap: var(--space-2);
  align-items: baseline;
  margin-bottom: var(--space-2);
}

.banner-form__title-row {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--space-2);
}

@media (min-width: 640px) {
  .banner-form__title-row {
    grid-template-columns: 1fr 1fr 1fr;
  }
}

.banner-form__accent-label {
  color: var(--color-primary-hover);
  font-weight: 600;
}

.banner-form__accent-input {
  color: var(--color-primary-hover);
  font-weight: 600;
}

.banner-form__point {
  display: grid;
  grid-template-columns: 150px 32px 1fr auto;
  align-items: center;
  gap: var(--space-2);
}

.banner-form__icon-preview {
  display: flex;
  justify-content: center;
  color: var(--color-primary);
}

.banner-form__point-actions {
  display: flex;
}

.banner-form__point-error {
  grid-column: 3 / -1;
}

@media (max-width: 640px) {
  .banner-form__point {
    grid-template-columns: 1fr 32px auto;
  }

  .banner-form__point-text {
    grid-column: 1 / -1;
    grid-row: 2;
  }

  .banner-form__point-error {
    grid-column: 1 / -1;
  }
}

.banner-form__add {
  align-self: flex-start;
}

.banner-form__images {
  display: grid;
  grid-template-columns: 1fr;
}

@media (min-width: 760px) {
  .banner-form__images {
    grid-template-columns: 2fr 1fr;
  }
}

.banner-form__bar {
  position: sticky;
  bottom: 0;
  z-index: 5;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
  background: var(--color-surface);
  box-shadow: 0 -4px 16px rgb(0 0 0 / 0.06);
}

.banner-form__save-error {
  margin: 0;
  flex: 1 1 240px;
}

.banner-form__bar-buttons {
  display: flex;
  gap: var(--space-2);
  margin-left: auto;
}

.banner-preview {
  margin-top: var(--space-5);
}

.banner-preview__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  margin-bottom: var(--space-3);
}

.banner-preview__head h2 {
  margin: 0;
}

.banner-preview__frame {
  margin: 0 auto;
  transition: max-width var(--transition-fast);
}

.banner-preview__frame--mobile {
  max-width: 393px;
}
</style>
