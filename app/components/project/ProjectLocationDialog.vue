<script setup lang="ts">
// Окно «Где будет ремонт?» перед публикацией заявки, если у проекта нет
// города. Без города заявку не находят мастера, выбравшие свой город на
// /marketplace. Само ничего не сохраняет: отдаёт Location родителю
// (см. pages/projects/[id]/works.vue), тот пишет его в проект и публикует.
// Визуально — та же панель, что у UiConfirmDialog.
import type { Location } from '~/api/types'

const props = defineProps<{
  open: boolean
  initial: Location | null
  saving?: boolean
  error?: string | null
}>()
const emit = defineEmits<{ save: [Location], cancel: [] }>()

const { t } = useI18n()

const city = ref('')
const district = ref('')

watch(() => props.open, (open) => {
  if (!open) return
  city.value = props.initial?.city ?? ''
  district.value = props.initial?.district ?? ''
}, { immediate: true })

function handleSave() {
  if (!city.value || props.saving) return
  emit('save', { city: city.value, district: district.value })
}
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="location-dialog__overlay" @click.self="emit('cancel')">
      <div class="location-dialog__panel" role="dialog" aria-modal="true" :aria-label="t('dialogs.publishLocation.title')">
        <h3 class="location-dialog__title">
          {{ t('dialogs.publishLocation.title') }}
        </h3>
        <p class="location-dialog__message">
          {{ t('dialogs.publishLocation.message') }}
        </p>

        <ProjectLocationFields v-model:city="city" v-model:district="district" />

        <p v-if="error" class="location-dialog__error">
          {{ error }}
        </p>

        <div class="location-dialog__actions">
          <button type="button" class="btn btn-secondary" @click="emit('cancel')">
            {{ t('common.cancel') }}
          </button>
          <button type="button" class="btn btn-primary" :disabled="!city || saving" @click="handleSave">
            {{ saving ? t('dialogs.publishLocation.confirming') : t('dialogs.publishLocation.confirm') }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.location-dialog__overlay {
  position: fixed;
  inset: 0;
  background: rgba(37, 37, 37, 0.32);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--space-4);
  z-index: 100;
}

.location-dialog__panel {
  width: 100%;
  max-width: 380px;
  background: var(--color-surface);
  border-radius: var(--radius-modal);
  box-shadow: var(--shadow-modal);
  padding: var(--space-6);
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.location-dialog__title {
  font-size: var(--font-h3-size);
  line-height: var(--font-h3-line);
  font-weight: 600;
  color: var(--color-text);
}

.location-dialog__message {
  font-size: var(--font-body-size);
  line-height: var(--font-body-line);
  color: var(--color-text-secondary);
}

.location-dialog__error {
  margin: 0;
  color: var(--color-error);
  font-size: var(--font-small-size);
}

.location-dialog__actions {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin-top: var(--space-2);
}

.location-dialog__actions .btn {
  width: 100%;
}

@media (min-width: 768px) {
  .location-dialog__panel {
    max-width: 480px;
  }

  .location-dialog__actions {
    flex-direction: row;
    flex-wrap: wrap;
    justify-content: flex-end;
  }

  .location-dialog__actions .btn {
    width: auto;
  }
}
</style>
