<script setup lang="ts">
import { LEGAL_UPDATED } from '~/content/legal'
import { registrationStepForError, type RegistrationStep } from '~/utils/password'

definePageMeta({ middleware: 'guest', layout: 'auth' })

const { t } = useI18n()

// Согласие с соглашением и политикой — обязательная галочка на шаге телефона;
// остаётся отмеченной, если пользователь вернётся к этому шагу.
const termsAccepted = ref(false)
useHead({ title: computed(() => t('auth.registerTitle')) })

const RESEND_COOLDOWN_SECONDS = 60

const { sendSMS, register, isLoading, error, clearError } = useAuth()
const route = useRoute()

// phone → code → password. Код вводится на шаге 2, но проверяется backend'ом
// только на шаге 3 — вместе с паролем, одним POST /auth/register/verify
// (отдельного "проверить код" нет). Поэтому ошибка финального запроса может
// вернуть пользователя на любой предыдущий шаг (registrationStepForError).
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
  const ok = await sendSMS(normalized, 'register')
  if (ok) {
    phone.value = normalized
    code.value = ''
    codeSentAt.value = Date.now()
    codeCooldown.value = RESEND_COOLDOWN_SECONDS
    step.value = 'code'
  }
}

async function handleResend() {
  if (await sendSMS(phone.value, 'register')) codeSentAt.value = Date.now()
}

function handleCodeSubmit(value: string) {
  clearError()
  code.value = value
  step.value = 'password'
}

async function handlePasswordSubmit(password: string) {
  const ok = await register(phone.value, code.value, password, LEGAL_UPDATED)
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
        {{ t('auth.registerHeading') }}
      </h1>
      <p class="auth-card__subtitle text-secondary">
        {{ t('auth.registerSubtitle') }}
      </p>

      <AuthPhoneForm :is-loading="isLoading" :submit-disabled="!termsAccepted" @submit="handlePhoneSubmit">
        <!-- Обязательное согласие: без галочки код не отправить. Редакция
             документов (LEGAL_UPDATED) уходит в регистрацию и сохраняется
             на backend. Ссылки — в новой вкладке, чтобы не потерять номер. -->
        <label class="auth-card__consent">
          <input v-model="termsAccepted" type="checkbox" class="auth-card__consent-box">
          <i18n-t keypath="siteInfo.registerConsent" tag="span" class="text-small" scope="global">
            <template #terms>
              <NuxtLink to="/terms" target="_blank" class="auth-card__link">{{ t('siteInfo.termsLink') }}</NuxtLink>
            </template>
            <template #privacy>
              <NuxtLink to="/privacy" target="_blank" class="auth-card__link">{{ t('siteInfo.privacyLink') }}</NuxtLink>
            </template>
          </i18n-t>
        </label>
      </AuthPhoneForm>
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
      {{ t('auth.haveAccount') }} <NuxtLink :to="{ path: '/auth/login', query: route.query }" class="auth-card__link">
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

.auth-card__consent {
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  line-height: 1.5;
  color: var(--color-text-secondary);
  cursor: pointer;
}

.auth-card__consent-box {
  flex-shrink: 0;
  width: 18px;
  height: 18px;
  margin-top: 2px;
  accent-color: var(--color-primary);
  cursor: pointer;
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
