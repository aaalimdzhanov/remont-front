<script setup lang="ts">
// Смена пароля вошедшим пользователем: текущий пароль + новый с
// подтверждением. Валидация нового — utils/password.ts (зеркало backend);
// "новый совпадает с текущим" проверяем тоже до запроса.
import { PASSWORD_MIN_LENGTH, validatePassword } from '~/utils/password'

defineProps<{ isLoading: boolean }>()
const emit = defineEmits<{ submit: [currentPassword: string, newPassword: string] }>()

const { t } = useI18n()

const current = ref('')
const next = ref('')
const confirmation = ref('')
const isVisible = ref(false)
const submitted = ref(false)
const currentRef = ref<HTMLInputElement | null>(null)

onMounted(() => {
  currentRef.value?.focus()
})

const nextIssue = computed(() => validatePassword(next.value))

const currentError = computed(() => (submitted.value && !current.value ? t('auth.changePassword.currentRequired') : null))
const nextError = computed(() => {
  if (!submitted.value) return null
  if (nextIssue.value) return t(`auth.passwordErrors.${nextIssue.value}`, { min: PASSWORD_MIN_LENGTH })
  if (current.value && next.value === current.value) return t('errors.password_unchanged')
  return null
})
const confirmationError = computed(() => {
  if (!submitted.value || nextError.value || confirmation.value === next.value) return null
  return t('auth.passwordErrors.mismatch')
})

function handleSubmit() {
  submitted.value = true
  if (currentError.value || nextError.value || confirmationError.value) return
  emit('submit', current.value, next.value)
}
</script>

<template>
  <form class="change-password" novalidate @submit.prevent="handleSubmit">
    <label class="field">
      <span class="field__label">{{ t('auth.changePassword.currentLabel') }}</span>
      <span class="change-password__input-wrap">
        <input
          ref="currentRef"
          v-model="current"
          :type="isVisible ? 'text' : 'password'"
          autocomplete="current-password"
          class="input change-password__input"
          :aria-invalid="currentError ? 'true' : undefined"
        >
        <button
          type="button"
          class="change-password__toggle"
          :aria-label="isVisible ? t('auth.hidePassword') : t('auth.showPassword')"
          :aria-pressed="isVisible"
          @click="isVisible = !isVisible"
        >
          <UiIcon :name="isVisible ? 'eye-off' : 'eye'" :size="18" />
        </button>
      </span>
      <span v-if="currentError" class="field__error">{{ currentError }}</span>
    </label>

    <label class="field">
      <span class="field__label">{{ t('auth.changePassword.newLabel') }}</span>
      <input
        v-model="next"
        :type="isVisible ? 'text' : 'password'"
        autocomplete="new-password"
        class="input"
        :aria-invalid="nextError ? 'true' : undefined"
      >
      <span v-if="nextError" class="field__error">{{ nextError }}</span>
      <span v-else class="change-password__hint text-small text-secondary">{{ t('auth.changePassword.newHint', { min: PASSWORD_MIN_LENGTH }) }}</span>
    </label>

    <label class="field">
      <span class="field__label">{{ t('auth.passwordConfirmLabel') }}</span>
      <input
        v-model="confirmation"
        :type="isVisible ? 'text' : 'password'"
        autocomplete="new-password"
        class="input"
        :aria-invalid="confirmationError ? 'true' : undefined"
      >
      <span v-if="confirmationError" class="field__error">{{ confirmationError }}</span>
    </label>

    <button type="submit" class="btn btn-primary change-password__submit" :disabled="isLoading">
      {{ isLoading ? t('auth.resetting') : t('auth.changePassword.submit') }}
    </button>
  </form>
</template>

<style scoped>
.change-password {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.change-password__input-wrap {
  position: relative;
  display: block;
}

.change-password__input {
  padding-right: 44px;
}

.change-password__toggle {
  position: absolute;
  top: 0;
  right: 0;
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: none;
  color: var(--color-text-secondary);
  cursor: pointer;
}

.change-password__hint {
  margin-top: 4px;
}

.change-password__submit {
  width: 100%;
}
</style>
