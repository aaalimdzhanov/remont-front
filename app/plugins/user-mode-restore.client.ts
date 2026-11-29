// Режим «клиент/мастер» хранится в cookie (её видит сервер) и в
// localStorage (прежнее хранилище). У кого cookie ещё нет, сервер (SSR)
// отрисовал страницу для 'client', и useState('user-mode') пришёл из
// payload с этим значением — инициализатор в useUserMode() localStorage уже
// не перечитает. Поэтому
// после hydration восстанавливаем сохранённый режим (utils/afterHydration.ts). Раньше hydration
// нельзя: серверный HTML отрисован для 'client'. Это незаметно — всё, что
// зависит от режима, показывается только после восстановления сессии
// (useAuth().initialize(), сетевой запрос), а он позже.
import { afterHydration } from '~/utils/afterHydration'
import { USER_MODE_COOKIE, USER_MODE_COOKIE_OPTIONS } from '~/composables/useUserMode'
import { isUserMode, readStoredUserMode } from '~/utils/userMode'
import type { UserMode } from '~/utils/userMode'

export default defineNuxtPlugin((nuxtApp) => {
  const cookie = useCookie<string | null>(USER_MODE_COOKIE, USER_MODE_COOKIE_OPTIONS)
  const mode = useState<UserMode>('user-mode', () => (isUserMode(cookie.value) ? cookie.value : readStoredUserMode()) ?? 'client')
  afterHydration(nuxtApp, () => {
    // Cookie уже есть — сервер отрисовал по ней, восстанавливать нечего.
    if (isUserMode(cookie.value)) return
    const stored = readStoredUserMode()
    if (!stored) return
    cookie.value = stored // перенос в cookie: дальше сервер знает режим
    if (mode.value !== stored) mode.value = stored
  })
})
