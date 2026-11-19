<script setup lang="ts">
// Модальная форма админки: заголовок, поля (slot), ошибка сохранения от
// backend и кнопки. Не закрывается сама: родитель закрывает её после
// успешного сохранения, а при ошибке форма остаётся открытой с текстом.
import type { ApiError } from '~/api/types'
import { adminErrorText } from '~/utils/adminCatalog'

const props = defineProps<{
  open: boolean
  title: string
  saving?: boolean
  error?: ApiError | null
  submitText?: string
}>()
const emit = defineEmits<{ submit: [], close: [] }>()
const { t } = useI18n()

const errorText = computed(() => (props.error ? adminErrorText(props.error) : null))

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && !props.saving) emit('close')
}
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="admin-dialog__overlay" @click.self="!saving && emit('close')" @keydown="onKeydown">
      <form
        class="admin-dialog__panel"
        role="dialog"
        aria-modal="true"
        :aria-label="title"
        novalidate
        @submit.prevent="emit('submit')"
      >
        <header class="admin-dialog__head">
          <h2 class="admin-dialog__title">
            {{ title }}
          </h2>
          <button type="button" class="btn-icon admin-dialog__close" :aria-label="t('common.close')" :disabled="saving" @click="emit('close')">
            <UiIcon name="close" :size="18" />
          </button>
        </header>

        <div class="admin-dialog__body admin-form">
          <slot />
        </div>

        <p v-if="errorText" class="admin-dialog__error" role="alert">
          <template v-if="errorText.key">
            {{ t(errorText.key) }}
          </template>
          <code v-if="errorText.detail" class="admin-code">{{ errorText.detail }}</code>
        </p>

        <footer class="admin-dialog__actions">
          <button type="button" class="btn btn-secondary" :disabled="saving" @click="emit('close')">
            {{ t('common.cancel') }}
          </button>
          <button type="submit" class="btn btn-primary" :disabled="saving">
            {{ saving ? t('common.saving') : (submitText ?? t('common.save')) }}
          </button>
        </footer>
      </form>
    </div>
  </Teleport>
</template>

<style scoped>
.admin-dialog__overlay {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: rgb(0 0 0 / 0.4);
}

.admin-dialog__panel {
  width: 100%;
  max-width: 560px;
  max-height: 92vh;
  display: flex;
  flex-direction: column;
  border-radius: var(--radius-panel) var(--radius-panel) 0 0;
  background: var(--color-surface);
  box-shadow: 0 10px 40px rgb(0 0 0 / 0.2);
}

@media (min-width: 640px) {
  .admin-dialog__overlay {
    align-items: center;
    padding: var(--space-4);
  }

  .admin-dialog__panel {
    border-radius: var(--radius-panel);
  }
}

.admin-dialog__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-4) var(--space-4) 0;
}

.admin-dialog__title {
  margin: 0;
  font-size: var(--font-h3-size);
  line-height: var(--font-h3-line);
  font-weight: 600;
}

.admin-dialog__close {
  border: none;
  background: none;
  cursor: pointer;
  color: var(--color-text-secondary);
}

.admin-dialog__body {
  padding: var(--space-4);
  overflow-y: auto;
}

.admin-dialog__error {
  margin: 0 var(--space-4);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-input);
  background: var(--color-error-subtle);
  color: var(--color-error);
  font-size: var(--font-small-size);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.admin-dialog__actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-2);
  padding: var(--space-4);
}
</style>
