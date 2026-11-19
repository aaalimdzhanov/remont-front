<script setup lang="ts">
definePageMeta({ middleware: 'guest', layout: 'auth' })

const { t } = useI18n()
useHead({ title: computed(() => t('auth.loginTitle')) })

// Вход — телефон + пароль, без SMS. Код приходит только при регистрации
// и восстановлении пароля (/auth/reset-password — туда же идут аккаунты,
// созданные до появления паролей: backend отвечает им invalid_credentials).
const { login, isAdmin, isLoading, error, clearError } = useAuth()
const route = useRoute()

function normalizePhone(raw: string): string {
  return raw.trim().replace(/[\s\-().]/g, '')
}

async function handleSubmit(rawPhone: string, password: string) {
  const ok = await login(normalizePhone(rawPhone), password)
  // ?redirect= — см. задание "Public Marketplace v1", секция AUTH GATE:
  // гость, попавший сюда с /marketplace/requests/{id} через MarketplaceAuthGate,
  // должен после входа вернуться туда же, а не всегда на /projects.
  // Без ?redirect= админ попадает в раздел каталога и тарифов, остальные —
  // в проекты. Обязательную смену пароля перехватит password-change.global.
  if (ok) await navigateTo(resolveAuthRedirect(route.query.redirect, isAdmin.value ? '/admin' : '/projects'))
}
</script>

<template>
  <div class="auth-card">
    <h1 class="text-h1">
      {{ t('auth.loginHeading') }}
    </h1>
    <p class="auth-card__subtitle text-secondary">
      {{ t('auth.loginSubtitle') }}
    </p>

    <AuthLoginForm
      :is-loading="isLoading"
      :forgot-to="{ path: '/auth/reset-password', query: route.query }"
      @submit="handleSubmit"
    />

    <p v-if="error" class="auth-card__error">
      {{ error.message }}
      <button type="button" class="auth-card__error-close" :aria-label="t('common.hideError')" @click="clearError">
        <UiIcon name="close" :size="14" />
      </button>
    </p>

    <div class="auth-card__divider">
      <span>{{ t('auth.or') }}</span>
    </div>

    <p class="auth-card__switch text-small">
      {{ t('auth.noAccount') }} <NuxtLink :to="{ path: '/auth/register', query: route.query }" class="auth-card__link">
        {{ t('auth.registerLink') }}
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

.auth-card__divider {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  color: var(--color-text-muted);
  font-size: var(--font-caption-size);
}

.auth-card__divider::before,
.auth-card__divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--color-border);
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
