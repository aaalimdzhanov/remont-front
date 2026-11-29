<script setup lang="ts">
// «Уведомления»: подключение Telegram (AppTelegramConnectCard). Ссылка — в
// меню профиля; мастер видит тот же блок и в своём профиле.
definePageMeta({ middleware: 'auth', layout: 'app' })

const { t } = useI18n()
useHead({ title: computed(() => t('telegram.pageTitle')) })
</script>

<template>
  <div class="notifications-page">
    <h1 class="text-h1">
      {{ t('telegram.pageTitle') }}
    </h1>
    <AppTelegramConnectCard />
    <p class="text-caption text-muted">
      {{ t('telegram.whatYouGet') }}
    </p>
  </div>
</template>

<style scoped>
.notifications-page {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  max-width: 640px;
  margin: 0 auto;
  padding: var(--space-4);
}
</style>
