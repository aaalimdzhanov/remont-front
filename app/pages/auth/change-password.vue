<script setup lang="ts">
// Смена пароля. Обязательная — когда /auth/me вернул
// password_change_required (сюда ведёт middleware/password-change.global.ts
// с ?redirect=): уйти можно только выйдя из аккаунта. Иначе — обычная
// смена по желанию. После успеха backend выдаёт новую сессию (прежние на
// других устройствах отозваны) — возвращаемся туда, откуда пришли.
definePageMeta({ middleware: 'auth', layout: 'auth' })

const { t } = useI18n()
useHead({ title: computed(() => t('auth.changePassword.title')) })

const { user, isAdmin, changePassword, logout, isLoading, error, clearError } = useAuth()
const route = useRoute()

const required = computed(() => user.value?.passwordChangeRequired === true)

onMounted(() => {
  clearError()
})

async function handleSubmit(currentPassword: string, newPassword: string) {
  const ok = await changePassword(currentPassword, newPassword)
  if (ok) await navigateTo(resolveAuthRedirect(route.query.redirect, isAdmin.value ? '/admin' : '/projects'))
}

async function handleLogout() {
  await logout()
  await navigateTo('/auth/login')
}
</script>

<template>
  <div class="auth-card">
    <div>
      <h1 class="text-h1">
        {{ t('auth.changePassword.title') }}
      </h1>
      <p class="auth-card__subtitle text-secondary">
        {{ t(required ? 'auth.changePassword.requiredSubtitle' : 'auth.changePassword.subtitle') }}
      </p>
    </div>

    <AuthChangePasswordForm :is-loading="isLoading" @submit="handleSubmit" />

    <p v-if="error" class="auth-card__error" role="alert">
      {{ error.message }}
      <button type="button" class="auth-card__error-close" :aria-label="t('common.hideError')" @click="clearError">
        <UiIcon name="close" :size="14" />
      </button>
    </p>

    <p class="auth-card__switch text-small">
      <button v-if="required" type="button" class="auth-card__link" @click="handleLogout">
        {{ t('auth.changePassword.logout') }}
      </button>
      <NuxtLink v-else :to="resolveAuthRedirect(route.query.redirect)" class="auth-card__link">
        {{ t('common.cancel') }}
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
  margin: var(--space-2) 0 0;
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
  border: none;
  background: none;
  padding: 0;
  font: inherit;
  cursor: pointer;
  color: var(--color-primary);
  text-decoration: none;
  font-weight: 500;
}

.auth-card__link:hover {
  text-decoration: underline;
}
</style>
