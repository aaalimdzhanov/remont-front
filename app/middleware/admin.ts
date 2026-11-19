// Раздел /admin: только для пользователей с ролью admin (GET /auth/me role).
// Это лишь UX — backend всё равно проверяет роль на каждом admin-запросе
// (не-админ получает 404). Client-only по той же причине, что и auth.ts:
// сессия восстанавливается из HttpOnly cookie только в браузере.
export default defineNuxtRouteMiddleware(async (to) => {
  if (import.meta.server) return

  const { isInitialized, isAuthenticated, isAdmin, initialize } = useAuth()
  if (!isInitialized.value) await initialize()

  if (!isAuthenticated.value) {
    return navigateTo({ path: '/auth/login', query: { redirect: to.fullPath } })
  }
  if (!isAdmin.value) {
    return navigateTo('/')
  }
})
