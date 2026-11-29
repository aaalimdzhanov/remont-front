// Свои поля definePageMeta().
declare module '#app' {
  interface PageMeta {
    // Публичная страница с SSR: показывается сразу, без заставки «Загрузка…»
    // на время восстановления сессии (см. app.vue).
    publicPage?: boolean
  }
}

export {}
