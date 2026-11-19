<script setup lang="ts">
// Выбор картинки слайда с превью: текущая картинка с сервера или только что
// выбранный файл (ещё не загружен — уйдёт при сохранении формы). Файл
// проверяется сразу (тип, размер), ошибка — под полем.
import { SLIDE_IMAGE_TYPES, slideImageError } from '~/utils/adminSlides'

const props = defineProps<{
  label: string
  hint?: string
  currentUrl: string | null
  file: File | null
  // Можно убрать картинку (мобильная); removed — уже помечена к удалению.
  removable?: boolean
  removed?: boolean
  aspect?: string
  // Узкое превью (мобильная картинка), а не на всю ширину формы.
  compact?: boolean
}>()
const emit = defineEmits<{ 'update:file': [file: File | null], 'update:removed': [removed: boolean] }>()
const { t } = useI18n()

const inputRef = ref<HTMLInputElement | null>(null)
const error = ref<string | null>(null)
const objectUrl = ref<string | null>(null)

watch(() => props.file, (file) => {
  if (objectUrl.value) URL.revokeObjectURL(objectUrl.value)
  objectUrl.value = file ? URL.createObjectURL(file) : null
}, { immediate: true })
onBeforeUnmount(() => {
  if (objectUrl.value) URL.revokeObjectURL(objectUrl.value)
})

const preview = computed(() => objectUrl.value ?? (props.removed ? null : props.currentUrl))

function onChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0] ?? null
  input.value = ''
  if (!file) return
  error.value = slideImageError(file)
  if (error.value) return
  emit('update:file', file)
  emit('update:removed', false)
}

function remove() {
  error.value = null
  emit('update:file', null)
  if (props.currentUrl) emit('update:removed', true)
}
</script>

<template>
  <div class="field image-picker">
    <span class="field__label">{{ label }}</span>
    <div class="image-picker__frame" :class="{ 'image-picker__frame--compact': compact }" :style="{ aspectRatio: aspect ?? '16 / 7' }">
      <img v-if="preview" :src="preview" alt="" class="image-picker__img">
      <button v-else type="button" class="image-picker__empty" @click="inputRef?.click()">
        <UiIcon name="camera" :size="22" />
        <span>{{ t('admin.slides.chooseImage') }}</span>
      </button>
    </div>
    <div class="image-picker__actions">
      <button type="button" class="btn btn-secondary btn-sm" @click="inputRef?.click()">
        <UiIcon name="camera" :size="14" />
        {{ preview ? t('admin.slides.replaceImage') : t('admin.slides.chooseImage') }}
      </button>
      <button v-if="removable && preview" type="button" class="btn btn-ghost btn-sm" @click="remove">
        <UiIcon name="trash" :size="14" />
        {{ t('admin.slides.removeImage') }}
      </button>
      <span v-if="file" class="admin-badge admin-badge--warning">{{ t('admin.slides.notUploadedYet') }}</span>
    </div>
    <input ref="inputRef" type="file" :accept="SLIDE_IMAGE_TYPES.join(',')" class="image-picker__input" @change="onChange">
    <span v-if="error" class="field__error">{{ t(error) }}</span>
    <span v-else-if="hint" class="admin-form__hint">{{ hint }}</span>
  </div>
</template>

<style scoped>
.image-picker__frame {
  width: 100%;
  border-radius: var(--radius-input);
  border: 1px dashed var(--color-border-strong);
  background: var(--color-surface-subtle);
  overflow: hidden;
}

.image-picker__frame--compact {
  width: 140px;
}

.image-picker__img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.image-picker__empty {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-1);
  border: none;
  background: none;
  color: var(--color-text-secondary);
  font: inherit;
  font-size: var(--font-small-size);
  cursor: pointer;
}

.image-picker__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  margin-top: var(--space-2);
}

.image-picker__input {
  display: none;
}
</style>
