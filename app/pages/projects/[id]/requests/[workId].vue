<script setup lang="ts">
// «Детали заявки» — /projects/{id}/requests/{workId}. Сюда ведут:
//   - «Разместить на бирже» / «Опубликовать» черновик на странице работ
//     (pages/projects/[id]/works.vue) — кнопки «Опубликовать» и
//     «Сохранить черновик»;
//   - «Изменить детали» у владельца открытой заявки
//     (pages/marketplace/requests/[id].vue) — одна кнопка «Сохранить».
// Логика и запросы — в composables/useRequestDetails.ts.
import type { RequestMaterials, RequestStartPreference } from '~/api/types'
import {
  MAX_REQUEST_DESCRIPTION,
  MAX_REQUEST_PHOTOS,
  REQUEST_MATERIALS,
  REQUEST_PHOTO_TYPES,
  START_PREFERENCES,
  materialsLabel,
  startPreferenceLabel,
} from '~/utils/requestDetails'

definePageMeta({ middleware: 'auth', layout: 'app' })

const route = useRoute()
const projectId = typeof route.params.id === 'string' ? route.params.id : ''
const workId = typeof route.params.workId === 'string' ? route.params.workId : ''

const { t } = useI18n()
const {
  phase, loadError,
  request, workTitle, roomName, isDraft, isEditable,
  city, district, startPreference, materials, description, photos,
  isSaving, saveError, showMissing, missing,
  uploadingCount, photoProblems, photoError,
  load, save, publish, addPhotos, removePhoto,
} = useRequestDetails(projectId, workId)

useHead({ title: computed(() => t('requestDetails.pageTitle')) })

onMounted(load)

const backHref = computed(() => (request.value && !isDraft.value
  ? `/marketplace/requests/${request.value.id}`
  : `/projects/${projectId}/works`))
const backLabel = computed(() => (request.value && !isDraft.value ? t('requestDetails.backToRequest') : t('requestDetails.backToWorks')))

const subtitle = computed(() => {
  if (!request.value) return ''
  const parts = [workTitle.value, roomName.value, formatQuantity(request.value.quantity, request.value.unit, t)]
  return parts.filter(Boolean).join(' · ')
})

const fieldMissing = (field: 'city' | 'startPreference' | 'materials') => showMissing.value && missing.value.includes(field)

const canAddMore = computed(() => photos.value.length + uploadingCount.value < MAX_REQUEST_PHOTOS)
const fileInput = ref<HTMLInputElement | null>(null)

function pickPhotos() {
  fileInput.value?.click()
}

async function handleFiles(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  if (files.length) await addPhotos(files)
}

function chooseStart(value: RequestStartPreference) {
  startPreference.value = value
}

function chooseMaterials(value: RequestMaterials) {
  materials.value = value
}

async function handlePublish() {
  const published = await publish()
  if (published) await navigateTo(`/marketplace/requests/${published.id}`)
  else if (missing.value.length) document.querySelector('.request-details__section--missing')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

async function handleSave() {
  if (!(await save())) return
  await navigateTo(backHref.value)
}
</script>

<template>
  <main class="request-details">
    <NuxtLink :to="backHref" class="request-details__back">
      <UiIcon name="chevron-left" :size="18" />
      {{ backLabel }}
    </NuxtLink>

    <div v-if="phase === 'loading'" class="request-details__status">
      <div class="request-details__spinner" aria-hidden="true" />
    </div>

    <div v-else-if="phase === 'not-found' || phase === 'error'" class="request-details__status">
      <UiIcon name="alert" :size="28" class="request-details__status-icon" />
      <p class="text-h3">
        {{ phase === 'not-found' ? t('requestDetails.notFoundTitle') : t('requestDetails.loadErrorTitle') }}
      </p>
      <p v-if="loadError && phase === 'error'" class="text-secondary">
        {{ loadError.message }}
      </p>
      <button v-if="phase === 'error'" type="button" class="btn btn-secondary" @click="load">
        {{ t('common.retry') }}
      </button>
    </div>

    <template v-else-if="request">
      <header class="request-details__header">
        <h1 class="text-h1">
          {{ t('requestDetails.pageTitle') }}
        </h1>
        <p v-if="subtitle" class="request-details__subtitle">
          {{ subtitle }}
        </p>
        <p class="text-secondary">
          {{ t('requestDetails.intro') }}
        </p>
      </header>

      <p v-if="!isEditable" class="request-details__notice">
        <UiIcon name="lock" :size="16" />
        {{ t('requestDetails.notEditable') }}
      </p>

      <fieldset class="request-details__form" :disabled="!isEditable || isSaving">
        <section class="request-details__section" :class="{ 'request-details__section--missing': fieldMissing('city') }">
          <h2 class="request-details__section-title">
            {{ t('requestDetails.cityTitle') }}
          </h2>
          <ProjectLocationFields v-model:city="city" v-model:district="district" />
          <p v-if="fieldMissing('city')" class="field__error">
            {{ t('requestDetails.cityRequired') }}
          </p>
          <p v-else class="text-caption text-muted">
            {{ t('requestDetails.cityHint') }}
          </p>
        </section>

        <section class="request-details__section" :class="{ 'request-details__section--missing': fieldMissing('startPreference') }">
          <h2 class="request-details__section-title">
            {{ t('requestDetails.startTitle') }}
          </h2>
          <div class="request-details__choices" role="radiogroup" :aria-label="t('requestDetails.startTitle')">
            <button
              v-for="option in START_PREFERENCES"
              :key="option"
              type="button"
              role="radio"
              class="request-details__choice"
              :class="{ 'request-details__choice--active': startPreference === option }"
              :aria-checked="startPreference === option"
              @click="chooseStart(option)"
            >
              {{ startPreferenceLabel(option, t) }}
            </button>
          </div>
          <p v-if="fieldMissing('startPreference')" class="field__error">
            {{ t('requestDetails.chooseOption') }}
          </p>
        </section>

        <section class="request-details__section" :class="{ 'request-details__section--missing': fieldMissing('materials') }">
          <h2 class="request-details__section-title">
            {{ t('requestDetails.materialsTitle') }}
          </h2>
          <div class="request-details__choices" role="radiogroup" :aria-label="t('requestDetails.materialsTitle')">
            <button
              v-for="option in REQUEST_MATERIALS"
              :key="option"
              type="button"
              role="radio"
              class="request-details__choice"
              :class="{ 'request-details__choice--active': materials === option }"
              :aria-checked="materials === option"
              @click="chooseMaterials(option)"
            >
              {{ materialsLabel(option, t) }}
            </button>
          </div>
          <p v-if="fieldMissing('materials')" class="field__error">
            {{ t('requestDetails.chooseOption') }}
          </p>
        </section>

        <section class="request-details__section">
          <h2 class="request-details__section-title">
            {{ t('requestDetails.descriptionTitle') }}
            <span class="request-details__optional">{{ t('requestDetails.optional') }}</span>
          </h2>
          <textarea
            v-model="description"
            class="input request-details__textarea"
            rows="4"
            :maxlength="MAX_REQUEST_DESCRIPTION"
            :placeholder="t('requestDetails.descriptionPlaceholder')"
          />
          <p class="text-caption text-muted request-details__counter">
            {{ t('requestDetails.descriptionCounter', { count: description.length, max: MAX_REQUEST_DESCRIPTION }) }}
          </p>
        </section>

        <section class="request-details__section">
          <h2 class="request-details__section-title">
            {{ t('requestDetails.photosTitle') }}
            <span class="request-details__optional">{{ t('requestDetails.optional') }}</span>
          </h2>
          <p class="text-caption text-muted">
            {{ t('requestDetails.photosHint') }}
          </p>
          <div class="request-details__photos">
            <div v-for="(photo, index) in photos" :key="photo.id" class="request-details__photo">
              <img :src="photo.url" :alt="t('requestDetails.photoAlt', { n: index + 1 })" loading="lazy">
              <button
                v-if="isEditable"
                type="button"
                class="request-details__photo-remove"
                :aria-label="t('requestDetails.removePhoto')"
                @click="removePhoto(photo.id)"
              >
                <UiIcon name="close" :size="14" />
              </button>
            </div>
            <div v-for="n in uploadingCount" :key="`uploading-${n}`" class="request-details__photo request-details__photo--uploading" :aria-label="t('requestDetails.uploading')">
              <div class="request-details__spinner request-details__spinner--small" aria-hidden="true" />
            </div>
            <button
              v-if="isEditable && canAddMore"
              type="button"
              class="request-details__photo request-details__photo-add"
              @click="pickPhotos"
            >
              <UiIcon name="camera" :size="22" />
              <span class="text-caption">{{ t('requestDetails.addPhoto') }}</span>
            </button>
          </div>
          <input
            ref="fileInput"
            type="file"
            class="request-details__file"
            :accept="REQUEST_PHOTO_TYPES.join(',')"
            multiple
            @change="handleFiles"
          >
          <p v-for="problem in new Set(photoProblems)" :key="problem" class="field__error">
            {{ t(`requestDetails.photoProblem.${problem}`) }}
          </p>
          <p v-if="photoError" class="field__error">
            {{ photoError.message }}
          </p>
        </section>
      </fieldset>

      <footer v-if="isEditable" class="request-details__footer">
        <p v-if="saveError" class="request-details__error">
          {{ saveError.message }}
        </p>
        <p v-if="isDraft" class="text-caption text-muted">
          {{ t('requestDetails.draftHint') }}
        </p>
        <div class="request-details__actions">
          <template v-if="isDraft">
            <button type="button" class="btn btn-secondary" :disabled="isSaving || uploadingCount > 0" @click="handleSave">
              {{ t('requestDetails.saveDraft') }}
            </button>
            <button type="button" class="btn btn-primary" :disabled="isSaving || uploadingCount > 0" @click="handlePublish">
              {{ isSaving ? t('requestDetails.publishing') : t('requestDetails.publish') }}
            </button>
          </template>
          <button v-else type="button" class="btn btn-primary" :disabled="isSaving || uploadingCount > 0" @click="handleSave">
            {{ isSaving ? t('requestDetails.saving') : t('requestDetails.save') }}
          </button>
        </div>
      </footer>
    </template>
  </main>
</template>

<style scoped>
.request-details {
  max-width: 640px;
  margin: 0 auto;
  padding: var(--space-4) var(--space-4) var(--space-8);
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  box-sizing: border-box;
}

.request-details__back {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  align-self: flex-start;
  color: var(--color-text-secondary);
  text-decoration: none;
  font-size: var(--font-small-size);
}

.request-details__back:hover {
  color: var(--color-text);
}

.request-details__status {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-8) 0;
  text-align: center;
}

.request-details__status-icon {
  color: var(--color-text-muted);
}

.request-details__spinner {
  width: 28px;
  height: 28px;
  border: 3px solid var(--color-border);
  border-top-color: var(--color-primary);
  border-radius: 999px;
  animation: request-details-spin 0.8s linear infinite;
}

.request-details__spinner--small {
  width: 20px;
  height: 20px;
  border-width: 2px;
}

@keyframes request-details-spin {
  to { transform: rotate(360deg); }
}

.request-details__header {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.request-details__subtitle {
  margin: 0;
  font-weight: 600;
  color: var(--color-text);
}

.request-details__notice {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin: 0;
  padding: var(--space-3);
  border-radius: var(--radius-card-lg);
  background: var(--color-surface-subtle);
  color: var(--color-text-secondary);
}

.request-details__form {
  margin: 0;
  padding: 0;
  border: 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.request-details__section {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card-lg);
  background: var(--color-surface);
}

.request-details__section--missing {
  border-color: var(--color-error);
}

.request-details__section-title {
  display: flex;
  align-items: baseline;
  gap: var(--space-2);
  margin: 0;
  font-size: var(--font-body-lg-size);
  font-weight: 600;
  color: var(--color-text);
}

.request-details__optional {
  font-size: var(--font-caption-size);
  font-weight: 400;
  color: var(--color-text-muted);
}

.request-details__choices {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.request-details__choice {
  padding: var(--space-2) var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: 999px;
  background: var(--color-surface);
  color: var(--color-text);
  font: inherit;
  font-size: var(--font-small-size);
  cursor: pointer;
  transition: border-color var(--transition-fast), background var(--transition-fast);
}

.request-details__choice:hover:not(:disabled) {
  border-color: var(--color-border-strong);
}

.request-details__choice--active {
  border-color: var(--color-primary);
  background: var(--color-primary);
  color: #fff;
}

.request-details__choice--active:hover:not(:disabled) {
  border-color: var(--color-primary);
}

.request-details__choice:disabled {
  cursor: default;
  opacity: 0.7;
}

.request-details__textarea {
  resize: vertical;
  min-height: 96px;
  font: inherit;
}

.request-details__counter {
  margin: 0;
  align-self: flex-end;
}

.request-details__photos {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
  gap: var(--space-2);
}

.request-details__photo {
  position: relative;
  aspect-ratio: 1;
  border-radius: var(--radius-card-lg);
  overflow: hidden;
  border: 1px solid var(--color-border);
  background: var(--color-surface-subtle);
}

.request-details__photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.request-details__photo--uploading {
  display: flex;
  align-items: center;
  justify-content: center;
}

.request-details__photo-remove {
  position: absolute;
  top: 4px;
  right: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: 0;
  border-radius: 999px;
  background: rgba(37, 37, 37, 0.65);
  color: #fff;
  cursor: pointer;
}

.request-details__photo-add {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-1);
  border-style: dashed;
  color: var(--color-text-secondary);
  font: inherit;
  cursor: pointer;
}

.request-details__photo-add:hover:not(:disabled) {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.request-details__file {
  display: none;
}

.request-details__footer {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.request-details__error {
  margin: 0;
  color: var(--color-error);
}

.request-details__actions {
  display: flex;
  flex-direction: column-reverse;
  gap: var(--space-2);
}

.request-details__actions .btn {
  width: 100%;
}

@media (min-width: 768px) {
  .request-details {
    padding-top: var(--space-6);
  }

  .request-details__actions {
    flex-direction: row;
    justify-content: flex-end;
  }

  .request-details__actions .btn {
    width: auto;
  }
}
</style>
