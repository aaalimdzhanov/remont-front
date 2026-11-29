<script setup lang="ts">
import { titleWithCount } from '~/utils/activity'

// Единая точка старта session initialization (см. useAuth().initialize()) и
// единая точка "не показывать реальный контент, пока не знаем auth state" —
// без этого SSR/самое первое hydration-окно могло бы на мгновение показать
// не тот экран (например, пустой список проектов вместо реальных), пока
// refresh+/me ещё не отработали. initialize() сам по себе idempotent —
// если middleware уже его вызвал, здесь просто переиспользуется тот же промис.
const { isInitialized, isAuthenticated, initialize } = useAuth()
const { t, locale } = useI18n()
const route = useRoute()

// <html lang> — язык страницы для поисковиков и экранных дикторов.
useHead({ htmlAttrs: { lang: locale } })

// Публичные страницы с SSR (definePageMeta({ publicPage: true })) видны
// сразу, не дожидаясь восстановления сессии: их текст одинаков для всех, и
// поисковик/превью ссылки должны получить его в HTML, а не заставку.
// Что на них зависит от входа (меню профиля, кнопки), обновится само.
const showContent = computed(() => isInitialized.value || route.meta.publicPage === true)

onMounted(() => {
  void initialize()
})

// Счётчики «что нового» (composables/useActivity.ts): опрос, пока
// пользователь вошёл, и число в заголовке вкладки — «(2) Мои заказы —
// ishonchliusta», заметно даже в фоновой вкладке. Суффикс бренда тот же,
// что titleTemplate в nuxt.config.
const activity = useActivity()
watch(isAuthenticated, (signedIn) => {
  if (signedIn) activity.startPolling()
  else {
    activity.stopPolling()
    activity.reset()
  }
}, { immediate: true })
onBeforeUnmount(() => activity.stopPolling())

const activityTotal = computed(() => activity.summary.value.newOffers + activity.summary.value.acceptedOffers)
// Строковый шаблон с %s (как в nuxt.config) в computed — пересобирается
// при каждой смене числа: «(2) %s — ishonchliusta».
useHead({
  titleTemplate: computed(() => titleWithCount('%s — ishonchliusta', activityTotal.value)),
})
</script>

<template>
  <div>
    <NuxtRouteAnnouncer />
    <!-- v-show на обёртке, не v-if/v-else и не v-show прямо на <NuxtPage>:
         Nuxt explicitly warns (NUXT_E4011) that conditionally RENDERING
         <NuxtPage> breaks its SSR/hydration bookkeeping (подтверждено
         реальным hydration mismatch с v-if); а v-show НАПРЯМУЮ на компоненте
         с non-element root (Suspense/RouterView внутри) тоже не работает —
         Vue явно предупреждает "directives will not function as intended".
         Поэтому <NuxtPage> всегда смонтирован без единой директивы на нём,
         а видимость переключается на обычном div-контейнере вокруг него. -->
    <div v-show="!showContent" class="app-splash">
      {{ t('common.loading') }}
    </div>
    <div v-show="showContent">
      <NuxtLayout>
        <NuxtPage />
      </NuxtLayout>
    </div>
  </div>
</template>

<style scoped>
.app-splash {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-text-muted);
  font-size: var(--font-body-size);
  background: var(--color-bg);
}
</style>
