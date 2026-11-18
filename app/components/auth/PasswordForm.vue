<script setup lang="ts">
// Последний шаг регистрации (mode 'register') и восстановления пароля
// (mode 'reset'): придумать пароль. Валидация — utils/password.ts
// (зеркало backend-политики); здесь только презентация и показ ошибки.
// Поле подтверждения — защита от опечатки в невидимом поле.
import { PASSWORD_MIN_LENGTH, validatePassword } from '~/utils/password'

const props = withDefaults(defineProps<{ isLoading: boolean, mode?: 'register' | 'reset' }>(), { mode: 'register' })
const labels = computed(() => props.mode === 'reset'
  ? { title: 'auth.resetPasswordTitle', subtitle: 'auth.resetPasswordSubtitle', submit: 'auth.resetSubmit', loading: 'auth.resetting' }
  : { title: 'auth.passwordTitle', subtitle: 'auth.passwordSubtitle', submit: 'auth.registerSubmit', loading: 'auth.registering' })
const emit = defineEmits<{ submit: [password: string], back: [] }>()

const { t } = useI18n()

const password = ref('')
const confirmation = ref('')
const isVisible = ref(false)
// Ошибки показываем только после первой попытки отправить — не ругаемся
// на каждый символ, пока человек ещё печатает.
const submitted = ref(false)
const inputRef = ref<HTMLInputElement | null>(null)

onMounted(() => {
  inputRef.value?.focus()
})

const passwordIssue = computed(() => validatePassword(password.value))
const mismatch = computed(() => confirmation.value !== password.value)

const passwordError = computed(() => {
  if (!submitted.value || !passwordIssue.value) return null
  return t(`auth.passwordErrors.${passwordIssue.value}`, { min: PASSWORD_MIN_LENGTH })
})
const confirmationError = computed(() => {
  if (!submitted.value || passwordIssue.value || !mismatch.value) return null
  return t('auth.passwordErrors.mismatch')
})

function handleSubmit() {
  submitted.value = true
  if (passwordIssue.value || mismatch.value) return
  emit('submit', password.value)
}
</script>

<template>
  <form class="password-form" novalidate @submit.prevent="handleSubmit">
    <div class="password-form__hint">
      <p class="text-h3">
        {{ t(labels.title) }}
      </p>
      <p class="text-small text-secondary">
        {{ t(labels.subtitle, { min: PASSWORD_MIN_LENGTH }) }}
      </p>
    </div>

    <label class="field">
      <span class="field__label">{{ t('auth.passwordLabel') }}</span>
      <span class="password-form__input-wrap">
        <input
          ref="inputRef"
          v-model="password"
          :type="isVisible ? 'text' : 'password'"
          autocomplete="new-password"
          class="input password-form__input"
          :aria-invalid="passwordError ? 'true' : undefined"
        >
        <button
          type="button"
          class="password-form__toggle"
          :aria-label="isVisible ? t('auth.hidePassword') : t('auth.showPassword')"
          :aria-pressed="isVisible"
          @click="isVisible = !isVisible"
        >
          <UiIcon :name="isVisible ? 'eye-off' : 'eye'" :size="18" />
        </button>
      </span>
      <span v-if="passwordError" class="field__error">{{ passwordError }}</span>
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

    <button type="submit" class="btn btn-primary password-form__submit" :disabled="isLoading">
      {{ isLoading ? t(labels.loading) : t(labels.submit) }}
    </button>

    <button type="button" class="btn btn-ghost password-form__back" :disabled="isLoading" @click="emit('back')">
      <UiIcon name="chevron-left" :size="16" />
      {{ t('auth.back') }}
    </button>
  </form>
</template>

<style scoped>
.password-form {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.password-form__hint {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.password-form__input-wrap {
  position: relative;
  display: block;
}

.password-form__input {
  padding-right: 44px;
}

.password-form__toggle {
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

.password-form__toggle:hover {
  color: var(--color-text);
}

.password-form__submit {
  width: 100%;
}

.password-form__back {
  align-self: center;
  padding: 0;
  height: auto;
}
</style>
