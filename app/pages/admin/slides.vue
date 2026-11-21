<script setup lang="ts">
// /admin/slides — слайдер главной: картинка (обязательна), мобильная
// картинка для узких экранов, заголовок и подзаголовок на ru/uz, кому
// показывать (гость/клиент/мастер), ссылка по клику, порядок, вкл/выкл и
// период показа [с, по). Публично показываются
// включённые слайды, у которых сейчас идёт период (GET /api/v1/slides).
import type { AdminSlide, AdminSlideFields } from '~/api/adminTypes'
import type { ApiError } from '~/api/types'
import { SLIDE_AUDIENCES, type SlideAudience } from '~/api/slides'
import { adminErrorText } from '~/utils/adminCatalog'
import {
  SLIDE_SUBTITLE_MAX,
  SLIDE_TITLE_MAX,
  adminSlideSubtitle,
  adminSlideTitle,
  isAllAudiences,
  isoToLocalInput,
  localInputToIso,
  slideStatus,
  toggleSlideAudience,
  validateSlideForm,
} from '~/utils/adminSlides'

definePageMeta({ middleware: 'admin', layout: 'admin' })

const { t, locale } = useI18n()
useHead({ title: computed(() => t('admin.nav.slides')) })

const { slides, loading, loadError, load, create, save, setActive, remove, move } = useAdminSlides()

onMounted(() => {
  void load()
})

const STATUS_BADGE: Record<string, string> = {
  visible: 'admin-badge--success',
  scheduled: 'admin-badge--warning',
  ended: '',
  inactive: '',
}

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat(locale.value === 'uz' ? 'uz-UZ' : 'ru-RU', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso))
}

function periodText(s: AdminSlide): string | null {
  if (s.startsAt && s.endsAt) return t('admin.slides.periodBoth', { from: formatDate(s.startsAt), to: formatDate(s.endsAt) })
  if (s.startsAt) return t('admin.slides.periodFrom', { from: formatDate(s.startsAt) })
  if (s.endsAt) return t('admin.slides.periodTo', { to: formatDate(s.endsAt) })
  return null
}

const listError = ref<string | null>(null)
const busyId = ref<string | null>(null)

function errorString(err: ApiError): string {
  const text = adminErrorText(err)
  return [text.key ? t(text.key) : '', text.detail].filter(Boolean).join(' ')
}

async function runOnSlide(id: string, action: () => Promise<ApiError | null>) {
  busyId.value = id
  listError.value = null
  const err = await action()
  busyId.value = null
  if (err) listError.value = errorString(err)
}

// ---- Форма ----
const editing = ref<AdminSlide | null>(null)
const formOpen = ref(false)
const saving = ref(false)
const saveError = ref<ApiError | null>(null)
const errors = ref<Record<string, string>>({})
const form = reactive({
  titleRu: '', titleUz: '', subtitleRu: '', subtitleUz: '', linkUrl: '',
  audiences: [...SLIDE_AUDIENCES] as SlideAudience[],
  sortOrder: '0', isActive: true, startsAt: '', endsAt: '',
})

// Кому показывать — для карточки: пусто, если всем (обычный случай).
function audiencesText(list: readonly SlideAudience[]): string | null {
  if (isAllAudiences(list)) return null
  return list.map(a => t(`admin.slides.audience.${a}`)).join(', ')
}
const imageFile = ref<File | null>(null)
const mobileFile = ref<File | null>(null)
const removeMobile = ref(false)

function openForm(item: AdminSlide | null) {
  editing.value = item
  form.titleRu = item?.titleRu ?? ''
  form.titleUz = item?.titleUz ?? ''
  form.subtitleRu = item?.subtitleRu ?? ''
  form.subtitleUz = item?.subtitleUz ?? ''
  form.audiences = item ? [...item.audiences] : [...SLIDE_AUDIENCES]
  form.linkUrl = item?.linkUrl ?? ''
  form.sortOrder = String(item?.sortOrder ?? (slides.value.length ? Math.max(...slides.value.map(s => s.sortOrder)) + 1 : 0))
  form.isActive = item?.isActive ?? true
  form.startsAt = isoToLocalInput(item?.startsAt ?? null)
  form.endsAt = isoToLocalInput(item?.endsAt ?? null)
  imageFile.value = null
  mobileFile.value = null
  removeMobile.value = false
  errors.value = {}
  saveError.value = null
  formOpen.value = true
}

function fieldsFromForm(): AdminSlideFields {
  const text = (v: string) => v.trim() || null
  return {
    titleRu: text(form.titleRu),
    titleUz: text(form.titleUz),
    subtitleRu: text(form.subtitleRu),
    subtitleUz: text(form.subtitleUz),
    linkUrl: text(form.linkUrl),
    audiences: [...form.audiences],
    sortOrder: Number(form.sortOrder),
    isActive: form.isActive,
    startsAt: localInputToIso(form.startsAt),
    endsAt: localInputToIso(form.endsAt),
  }
}

async function submitForm() {
  errors.value = validateSlideForm(form)
  if (!editing.value && !imageFile.value) errors.value.image = 'admin.slides.errors.imageRequired'
  if (Object.keys(errors.value).length > 0) return
  saving.value = true
  saveError.value = editing.value
    ? await save(editing.value.id, fieldsFromForm(), { image: imageFile.value, mobile: mobileFile.value, removeMobile: removeMobile.value })
    : await create(imageFile.value!, fieldsFromForm(), mobileFile.value)
  saving.value = false
  if (!saveError.value) formOpen.value = false
}

// ---- Удаление ----
const deleting = ref<AdminSlide | null>(null)
const deleteBusy = ref(false)

async function confirmDelete() {
  if (!deleting.value) return
  const id = deleting.value.id
  deleteBusy.value = true
  await runOnSlide(id, () => remove(id))
  deleteBusy.value = false
  deleting.value = null
}
</script>

<template>
  <div>
    <div class="admin-page__head">
      <div>
        <h1 class="text-h1 admin-page__title">
          {{ t('admin.nav.slides') }}
        </h1>
        <p class="admin-page__lead text-small">
          {{ t('admin.slides.lead') }}
        </p>
      </div>
      <button type="button" class="btn btn-primary" @click="openForm(null)">
        <UiIcon name="plus" :size="16" />
        {{ t('admin.slides.add') }}
      </button>
    </div>

    <p v-if="listError" class="admin-banner admin-banner--error text-small" role="alert">
      {{ listError }}
    </p>

    <div v-if="loadError" class="admin-state">
      <p>{{ loadError.message }}</p>
      <button type="button" class="btn btn-secondary" @click="load">
        {{ t('common.retry') }}
      </button>
    </div>
    <p v-else-if="loading && slides.length === 0" class="admin-state">
      {{ t('common.loading') }}
    </p>
    <p v-else-if="slides.length === 0" class="admin-state">
      {{ t('admin.slides.empty') }}
    </p>

    <ol v-else class="slides-list">
      <li v-for="(s, index) in slides" :key="s.id" class="slide-card" :class="{ 'slide-card--muted': !s.visibleNow, 'slide-card--busy': busyId === s.id }">
        <div class="slide-card__media">
          <img :src="s.imageUrl" alt="" class="slide-card__img" loading="lazy">
          <img v-if="s.mobileImageUrl" :src="s.mobileImageUrl" alt="" class="slide-card__mobile" loading="lazy" :title="t('admin.slides.mobileImage')">
        </div>

        <div class="slide-card__body">
          <div class="slide-card__badges">
            <span class="admin-badge" :class="STATUS_BADGE[slideStatus(s)]">{{ t(`admin.slides.status.${slideStatus(s)}`) }}</span>
            <span class="admin-sub">№ {{ s.sortOrder }}</span>
          </div>
          <p class="slide-card__title">
            {{ adminSlideTitle(s) || t('admin.slides.noTitle') }}
          </p>
          <p v-if="adminSlideSubtitle(s)" class="slide-card__subtitle text-small text-secondary">
            {{ adminSlideSubtitle(s) }}
          </p>
          <p v-if="audiencesText(s.audiences)" class="admin-sub">
            {{ t('admin.slides.audienceOnly', { list: audiencesText(s.audiences) }) }}
          </p>
          <p v-if="s.linkUrl" class="admin-sub">
            <UiIcon name="pin" :size="12" /> <code class="admin-code">{{ s.linkUrl }}</code>
          </p>
          <p v-if="periodText(s)" class="admin-sub">
            {{ periodText(s) }}
          </p>
        </div>

        <div class="slide-card__actions">
          <label class="admin-check">
            <input type="checkbox" :checked="s.isActive" :disabled="busyId === s.id" @change="runOnSlide(s.id, () => setActive(s, !s.isActive))">
            {{ t('admin.slides.active') }}
          </label>
          <div class="slide-card__buttons">
            <button type="button" class="btn btn-ghost btn-sm" :disabled="index === 0 || busyId !== null" :aria-label="t('admin.slides.moveUp')" @click="runOnSlide(s.id, () => move(s.id, -1))">
              ↑
            </button>
            <button type="button" class="btn btn-ghost btn-sm" :disabled="index === slides.length - 1 || busyId !== null" :aria-label="t('admin.slides.moveDown')" @click="runOnSlide(s.id, () => move(s.id, 1))">
              ↓
            </button>
            <button type="button" class="btn btn-secondary btn-sm" @click="openForm(s)">
              <UiIcon name="edit" :size="14" />
              {{ t('admin.common.edit') }}
            </button>
            <button type="button" class="btn btn-ghost btn-sm" :aria-label="t('common.delete')" @click="deleting = s">
              <UiIcon name="trash" :size="14" />
            </button>
          </div>
        </div>
      </li>
    </ol>

    <AdminFormDialog
      :open="formOpen"
      :title="t(editing ? 'admin.slides.editTitle' : 'admin.slides.addTitle')"
      :saving="saving"
      :error="saveError"
      @submit="submitForm"
      @close="formOpen = false"
    >
      <AdminImagePicker
        v-model:file="imageFile"
        :label="t('admin.slides.image')"
        :hint="t('admin.slides.imageHint')"
        :current-url="editing?.imageUrl ?? null"
      />
      <span v-if="errors.image" class="field__error">{{ t(errors.image) }}</span>
      <AdminImagePicker
        v-model:file="mobileFile"
        v-model:removed="removeMobile"
        :label="t('admin.slides.mobileImage')"
        :hint="t('admin.slides.mobileImageHint')"
        :current-url="editing?.mobileImageUrl ?? null"
        aspect="9 / 16"
        compact
        removable
      />
      <template v-for="lang in (['Ru', 'Uz'] as const)" :key="lang">
        <label class="field">
          <span class="field__label">{{ t('admin.slides.title') }} · {{ t(`admin.slides.lang${lang}`) }}</span>
          <input v-model="form[`title${lang}`]" class="input" :maxlength="SLIDE_TITLE_MAX" autocomplete="off">
          <span v-if="errors[`title${lang}`]" class="field__error">{{ t(errors[`title${lang}`]!) }}</span>
        </label>
        <label class="field">
          <span class="field__label">{{ t('admin.slides.subtitle') }} · {{ t(`admin.slides.lang${lang}`) }}</span>
          <textarea v-model="form[`subtitle${lang}`]" class="input" rows="2" :maxlength="SLIDE_SUBTITLE_MAX" />
          <span v-if="errors[`subtitle${lang}`]" class="field__error">{{ t(errors[`subtitle${lang}`]!) }}</span>
        </label>
      </template>
      <p class="admin-form__hint" style="margin-top: calc(-1 * var(--space-2))">
        {{ t('admin.slides.langHint') }}
      </p>
      <fieldset class="slide-form__audiences">
        <legend class="field__label">
          {{ t('admin.slides.audienceLabel') }}
        </legend>
        <div class="slide-form__audience-list">
          <label v-for="a in SLIDE_AUDIENCES" :key="a" class="admin-check">
            <input type="checkbox" :checked="form.audiences.includes(a)" @change="form.audiences = toggleSlideAudience(form.audiences, a)">
            {{ t(`admin.slides.audience.${a}`) }}
          </label>
        </div>
        <span v-if="errors.audiences" class="field__error">{{ t(errors.audiences) }}</span>
      </fieldset>
      <label class="field">
        <span class="field__label">{{ t('admin.slides.link') }}</span>
        <input v-model="form.linkUrl" class="input" autocomplete="off" spellcheck="false" placeholder="/marketplace">
        <span v-if="errors.linkUrl" class="field__error">{{ t(errors.linkUrl) }}</span>
        <span v-else class="admin-form__hint">{{ t('admin.slides.linkHint') }}</span>
      </label>
      <div class="admin-form__row">
        <label class="field">
          <span class="field__label">{{ t('admin.slides.startsAt') }}</span>
          <input v-model="form.startsAt" type="datetime-local" class="input">
        </label>
        <label class="field">
          <span class="field__label">{{ t('admin.slides.endsAt') }}</span>
          <input v-model="form.endsAt" type="datetime-local" class="input">
          <span v-if="errors.endsAt" class="field__error">{{ t(errors.endsAt) }}</span>
        </label>
      </div>
      <p class="admin-form__hint" style="margin-top: calc(-1 * var(--space-2))">
        {{ t('admin.slides.periodHint') }}
      </p>
      <div class="admin-form__row">
        <label class="field">
          <span class="field__label">{{ t('admin.fields.sortOrder') }}</span>
          <input v-model="form.sortOrder" class="input" inputmode="numeric">
          <span v-if="errors.sortOrder" class="field__error">{{ t(errors.sortOrder) }}</span>
        </label>
        <label class="admin-check" style="align-self: end; min-height: 44px">
          <input v-model="form.isActive" type="checkbox">
          {{ t('admin.slides.activeLabel') }}
        </label>
      </div>
    </AdminFormDialog>

    <UiConfirmDialog
      :open="deleting !== null"
      :title="t('admin.slides.deleteTitle')"
      :message="t('admin.slides.deleteMessage')"
      :confirm-text="t('common.delete')"
      danger
      :confirm-disabled="deleteBusy"
      @confirm="confirmDelete"
      @cancel="deleting = null"
    />
  </div>
</template>

<style scoped>
.slides-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.slide-card {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--space-3);
  padding: var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
  background: var(--color-surface);
  transition: opacity var(--transition-fast);
}

.slide-card--busy {
  opacity: 0.6;
}

.slide-card--muted .slide-card__img {
  filter: grayscale(0.6);
  opacity: 0.75;
}

.slide-card__media {
  position: relative;
  aspect-ratio: 16 / 7;
  border-radius: var(--radius-input);
  overflow: hidden;
  background: var(--color-surface-subtle);
}

.slide-card__img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.slide-card__mobile {
  position: absolute;
  right: 6px;
  bottom: 6px;
  width: 14%;
  aspect-ratio: 9 / 16;
  object-fit: cover;
  border-radius: 6px;
  border: 2px solid var(--color-surface);
  box-shadow: 0 2px 6px rgb(0 0 0 / 0.25);
}

.slide-card__body {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.slide-card__body p {
  margin: 0;
}

.slide-card__badges {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.slide-form__audiences {
  border: none;
  margin: 0;
  padding: 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.slide-form__audience-list {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2) var(--space-4);
}

.slide-card__title {
  font-weight: 600;
}

.slide-card__subtitle {
  overflow-wrap: anywhere;
}

.slide-card__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}

.slide-card__buttons {
  display: flex;
  gap: var(--space-1);
}

@media (min-width: 760px) {
  .slide-card {
    grid-template-columns: 260px 1fr auto;
    align-items: center;
  }

  .slide-card__actions {
    flex-direction: column;
    align-items: flex-end;
  }
}
</style>
