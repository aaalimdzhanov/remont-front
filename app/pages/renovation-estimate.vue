<script setup lang="ts">
// /renovation-estimate — тот же быстрый калькулятор, что вверху
// /marketplace (RenovationQuickEstimate.vue), отдельной страницей: прямая
// ссылка, которой можно поделиться. Раньше здесь был 5-шаговый wizard —
// заменён одним экраном с автопересчётом (состояние жилья и список работ —
// под "Уточнить параметры").
//
// Без middleware:'auth' — калькулятор публичный, backend-эндпоинт stateless
// (см. app/api/renovationEstimate.ts).
definePageMeta({ layout: 'app' })

const { t } = useI18n()
useHead({ title: computed(() => t('marketplace.renovationEstimatePageTitle')) })
</script>

<template>
  <main class="estimate-page">
    <NuxtLink to="/marketplace" class="btn btn-ghost estimate-page__back">
      <UiIcon name="chevron-left" :size="16" />
      {{ t('common.back') }}
    </NuxtLink>
    <RenovationQuickEstimate title-tag="h1" />
  </main>
</template>

<style scoped>
.estimate-page {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  max-width: 1040px;
  margin: 0 auto;
  padding: var(--space-5) var(--space-4) var(--space-16);
}

.estimate-page__back {
  align-self: flex-start;
  padding: 0;
  height: auto;
}
</style>
