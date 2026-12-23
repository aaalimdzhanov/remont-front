<script setup lang="ts">
// Вход: телефон + пароль (POST /auth/login). SMS-код при входе не нужен —
// он только для регистрации и восстановления пароля (forgotTo).
// Нормализация телефона — в странице, как у PhoneForm.
import type { RouteLocationRaw } from 'vue-router'

defineProps<{ isLoading: boolean, forgotTo: RouteLocationRaw }>()
const emit = defineEmits<{ submit: [phone: string, password: string] }>()

const { t } = useI18n()

const phone = ref('+998')
// Автозаполнение iOS дописывает номер с кодом страны к уже стоящему
// "+998": убираем дубль сразу, чтобы человек видел правильный номер.
watch(phone, (value) => {
  const fixed = fixDuplicatedCountryCode(value)
  if (fixed !== value) phone.value = fixed
})
const password = ref('')
const isVisible = ref(false)
const phoneRef = ref<HTMLInputElement | null>(null)

onMounted(() => {
  phoneRef.value?.focus()
})

function handleSubmit() {
  const trimmed = phone.value.trim()
  if (!trimmed || !password.value) return
  emit('submit', trimmed, password.value)
}
</script>

<template>
  <form class="login-form" @submit.prevent="handleSubmit">
    <label class="field">
      <span class="field__label">{{ t('auth.phoneLabel') }}</span>
      <input
        ref="phoneRef"
        v-model="phone"
        type="tel"
        inputmode="tel"
        autocomplete="tel"
        placeholder="+998 90 123 45 67"
        class="input"
        required
      >
    </label>

    <div class="field">
      <span class="login-form__label-row">
        <label for="login-password" class="field__label">{{ t('auth.passwordLabel') }}</label>
        <NuxtLink :to="forgotTo" class="login-form__forgot text-small">
          {{ t('auth.forgotPassword') }}
        </NuxtLink>
      </span>
      <span class="login-form__input-wrap">
        <input
          id="login-password"
          v-model="password"
          :type="isVisible ? 'text' : 'password'"
          autocomplete="current-password"
          class="input login-form__input"
          required
        >
        <button
          type="button"
          class="login-form__toggle"
          :aria-label="isVisible ? t('auth.hidePassword') : t('auth.showPassword')"
          :aria-pressed="isVisible"
          @click="isVisible = !isVisible"
        >
          <UiIcon :name="isVisible ? 'eye-off' : 'eye'" :size="18" />
        </button>
      </span>
    </div>

    <button type="submit" class="btn btn-primary login-form__submit" :disabled="isLoading">
      {{ isLoading ? t('auth.loggingIn') : t('auth.loginSubmit') }}
    </button>
  </form>
</template>

<style scoped>
.login-form {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.login-form__label-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-2);
}

.login-form__forgot {
  color: var(--color-primary);
  text-decoration: none;
  font-weight: 500;
}

.login-form__forgot:hover {
  text-decoration: underline;
}

.login-form__input-wrap {
  position: relative;
  display: block;
}

.login-form__input {
  padding-right: 44px;
}

.login-form__toggle {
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

.login-form__toggle:hover {
  color: var(--color-text);
}

.login-form__submit {
  width: 100%;
}
</style>
