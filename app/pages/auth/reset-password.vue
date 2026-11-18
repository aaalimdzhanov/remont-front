<script setup lang="ts">
import { registrationStepForError, type RegistrationStep } from '~/utils/password'

definePageMeta({ middleware: 'guest', layout: 'auth' })

const { t } = useI18n()
useHead({ title: computed(() => t('auth.resetTitle')) })

const RESEND_COOLDOWN_SECONDS = 60

const { sendSMS, resetPassword, isLoading, error, clearError } = useAuth()
const route = useRoute()

// "Забыли пароль" (и первый пароль для аккаунтов, созданных до паролей):
// phone → code → новый пароль, как регистрация (см. register.vue), но с
// SMS-кодом для сброса и POST /auth/password/reset, после которого человек
// сразу вошёл. На неизвестный номер backend тоже отвечает 204 (не выдаёт,
// есть ли аккаунт) — SMS просто не придёт.
const step = ref<RegistrationStep>('phone')
const phone = ref('')
const code = ref('')
// Когда ушёл последний SMS — чтобы при возврате на шаг кода (неверный/
// просроченный код) таймер "Отправить ещё раз" продолжился, а не начался
// заново с 60 секунд.
const codeSentAt = ref(0)
const codeCooldown = ref(RESEND_COOLDOWN_SECONDS)

function normalizePhone(raw: string): string {
  // То же лёгкое форматирование-стрипание, что и backend делает сам перед
  // валидацией (NormalizePhone в user/phone.go) — не пытаемся сами
  // валидировать E.164, только убираем то, что человек обычно печатает.
  return raw.trim().replace(/[\s\-().]/g, '')
}

function remainingCooldown(): number {
  const elapsed = Math.floor((Date.now() - codeSentAt.value) / 1000)
  return Math.max(0, RESEND_COOLDOWN_SECONDS - elapsed)
}

async function handlePhoneSubmit(rawPhone: string) {
  const normalized = normalizePhone(rawPhone)
  const ok = await sendSMS(normalized, 'password_reset')
  if (ok) {
    phone.value = normalized
    code.value = ''
    codeSentAt.value = Date.now()
    codeCooldown.value = RESEND_COOLDOWN_SECONDS
    step.value = 'code'
  }
}

async function handleResend() {
  if (await sendSMS(phone.value, 'password_reset')) codeSentAt.value = Date.now()
}

function handleCodeSubmit(value: string) {
  clearError()
  code.value = value
  step.value = 'password'
}

async function handlePasswordSubmit(password: string) {
  const ok = await resetPassword(phone.value, code.value, password)
  // ?redirect= — см. login.vue / utils/authRedirect.ts.
  if (ok) {
    await navigateTo(resolveAuthRedirect(route.query.redirect))
    return
  }
  const target = registrationStepForError(error.value?.code)
  if (target === 'code') {
    code.value = ''
    codeCooldown.value = remainingCooldown()
  }
  step.value = target
}

function handleBackToPhone() {
  clearError()
  step.value = 'phone'
}

function handleBackToCode() {
  clearError()
  codeCooldown.value = remainingCooldown()
  step.value = 'code'
}
</script>

<template>
  <div class="auth-card">
    <template v-if="step === 'phone'">
      <h1 class="text-h1">
        {{ t('auth.resetHeading') }}
      </h1>
      <p class="auth-card__subtitle text-secondary">
        {{ t('auth.resetSubtitle') }}
      </p>

      <AuthPhoneForm :is-loading="isLoading" @submit="handlePhoneSubmit" />
    </template>

    <AuthSmsCodeForm
      v-else-if="step === 'code'"
      :phone="phone"
      :is-loading="isLoading"
      :cooldown-seconds="codeCooldown"
      @submit="handleCodeSubmit"
      @resend="handleResend"
      @back="handleBackToPhone"
    />

    <AuthPasswordForm
      v-else
      mode="reset"
      :is-loading="isLoading"
      @submit="handlePasswordSubmit"
      @back="handleBackToCode"
    />

    <p v-if="error" class="auth-card__error">
      {{ error.message }}
      <button type="button" class="auth-card__error-close" :aria-label="t('common.hideError')" @click="clearError">
        <UiIcon name="close" :size="14" />
      </button>
    </p>

    <p v-if="step === 'phone'" class="auth-card__switch text-small">
      {{ t('auth.rememberedPassword') }} <NuxtLink :to="{ path: '/auth/login', query: route.query }" class="auth-card__link">
        {{ t('auth.loginLink') }}
      </NuxtLink>
    </p>
  </div>
</template>

<style scoped>
.auth-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.auth-card__subtitle {
  margin-top: calc(-1 * var(--space-3));
}

.auth-card__error {
  margin: 0;
  padding: var(--space-3);
  border-radius: var(--radius-input);
  background: var(--color-error-subtle);
  color: var(--color-error);
  font-size: var(--font-small-size);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}

.auth-card__error-close {
  border: none;
  background: none;
  color: inherit;
  cursor: pointer;
  display: flex;
  flex-shrink: 0;
}

.auth-card__switch {
  text-align: center;
  color: var(--color-text-secondary);
}

.auth-card__link {
  color: var(--color-primary);
  text-decoration: none;
  font-weight: 500;
}

.auth-card__link:hover {
  text-decoration: underline;
}
</style>
