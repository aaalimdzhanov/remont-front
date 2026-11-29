// Режим «клиент/мастер» хранится только в localStorage (utils/userMode.ts).
// Если страницу отрисовал сервер (SSR), useState('user-mode') пришёл в
// браузер из серверного payload со значением по умолчанию 'client', и
// инициализатор в useUserMode() уже не перечитает localStorage. Поэтому
// после hydration восстанавливаем сохранённый режим (utils/afterHydration.ts). Раньше hydration
// нельзя: серверный HTML отрисован для 'client'. Это незаметно — всё, что
// зависит от режима, показывается только после восстановления сессии
// (useAuth().initialize(), сетевой запрос), а он позже.
import { afterHydration } from '~/utils/afterHydration'
import { readStoredUserMode } from '~/utils/userMode'
import type { UserMode } from '~/utils/userMode'

export default defineNuxtPlugin((nuxtApp) => {
  const mode = useState<UserMode>('user-mode', () => readStoredUserMode() ?? 'client')
  afterHydration(nuxtApp, () => {
    const stored = readStoredUserMode()
    if (stored && mode.value !== stored) mode.value = stored
  })
})
