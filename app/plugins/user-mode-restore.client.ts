// Режим «клиент/мастер» хранится только в localStorage (utils/userMode.ts).
// Если страницу отрисовал сервер (SSR), useState('user-mode') пришёл в
// браузер из серверного payload со значением по умолчанию 'client', и
// инициализатор в useUserMode() уже не перечитает localStorage. Поэтому
// после монтирования восстанавливаем сохранённый режим. Раньше hydration
// нельзя: серверный HTML отрисован для 'client'. Это незаметно — всё, что
// зависит от режима, показывается только после восстановления сессии
// (useAuth().initialize(), сетевой запрос), а он позже.
import { readStoredUserMode } from '~/utils/userMode'
import type { UserMode } from '~/utils/userMode'

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.hook('app:mounted', () => {
    const stored = readStoredUserMode()
    const mode = useState<UserMode>('user-mode', () => stored ?? 'client')
    if (stored && mode.value !== stored) mode.value = stored
  })
})
