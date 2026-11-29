// Обязательная смена пароля: если /auth/me вернул password_change_required
// (админ, созданный при старте сервера с паролем из ADMIN_PASSWORD), любая
// страница ведёт на /auth/change-password, а после смены — обратно
// (?redirect=). Это только UX: настоящий запрет держит backend
// (admin API отвечает 403 password_change_required, флаг — в БД).
// Client-only, как auth.ts: сессия восстанавливается только в браузере.
//
// Страница, отрисованная сервером (публичные страницы с SSR, см. app.vue
// publicPage): при её hydration сессию НЕ ждём — сервер рисовал гостя, и
// пользователь, появившийся до hydration, дал бы mismatch (шапка, меню).
// Сессия восстановится после hydration (utils/afterHydration.ts), и
// проверка пароля выполнится тогда же.
const CHANGE_PASSWORD_PATH = '/auth/change-password'

export default defineNuxtRouteMiddleware(async (to) => {
  if (import.meta.server) return
  if (to.path === CHANGE_PASSWORD_PATH) return

  const { isInitialized, user, initialize } = useAuth()
  const nuxtApp = useNuxtApp()

  if (!isInitialized.value && nuxtApp.isHydrating && nuxtApp.payload.serverRendered) {
    afterHydration(nuxtApp, () => {
      void initialize().then(() => {
        if (user.value?.passwordChangeRequired && nuxtApp.$router.currentRoute.value.path !== CHANGE_PASSWORD_PATH) {
          void nuxtApp.runWithContext(() => navigateTo({ path: CHANGE_PASSWORD_PATH, query: { redirect: to.fullPath } }))
        }
      })
    })
    return
  }

  if (!isInitialized.value) await initialize()

  if (user.value?.passwordChangeRequired) {
    return navigateTo({ path: CHANGE_PASSWORD_PATH, query: { redirect: to.fullPath } })
  }
})
