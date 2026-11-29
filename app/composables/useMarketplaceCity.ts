// Город на главной (/marketplace) — один выбор в шапке (AppLocationSwitch)
// для вкладок «Заявки» и «Мастера». Хранится в requestFilters.city
// (useMarketplace) — фильтр заявок уже умеет по нему фильтровать, мастера
// фильтруются тем же значением (filterContractorsByCity). Запоминается в
// cookie (и localStorage): при следующем заходе город выбирать заново не нужно.
//
// null — весь Узбекистан. Значения — канонические RU-строки из
// LOCATION_CITIES (не зависят от языка интерфейса).
import { LOCATION_CITIES } from '~/utils/location'

const STORAGE_KEY = 'marketplace-city'

export function parseStoredCity(value: string | null): string | null {
  return value && LOCATION_CITIES.includes(value) ? value : null
}

const CITY_COOKIE = 'ishonchliusta_city'

export function useMarketplaceCity() {
  const { requestFilters, setRequestFilter } = useMarketplace()
  const restored = useState<boolean>('marketplace-city-restored', () => false)
  // Город и в cookie: её читает сервер (SSR главной), чтобы сразу отдать
  // заявки и мастеров выбранного города. localStorage — прежнее хранилище.
  const cookie = useCookie<string | null>(CITY_COOKIE, { maxAge: 60 * 60 * 24 * 365, sameSite: 'lax', path: '/' })

  const city = computed(() => requestFilters.value.city)

  function setCity(value: string | null) {
    const next = parseStoredCity(value)
    setRequestFilter({ city: next })
    cookie.value = next
    try {
      if (next) localStorage.setItem(STORAGE_KEY, next)
      else localStorage.removeItem(STORAGE_KEY)
    } catch {
      // приватный режим / storage запрещён — просто не запоминаем
    }
  }

  // Один раз за сессию (дальше состояние живёт в useState). Из cookie — и
  // на сервере, и в браузере одинаково, поэтому можно вызывать прямо в
  // setup страницы. Перенос из localStorage (у кого cookie ещё нет) — только
  // в браузере и после hydration, иначе расхождение с серверной разметкой.
  function restore() {
    const fromCookie = parseStoredCity(cookie.value ?? null)
    // На сервере флаг restored не ставим: он ушёл бы в браузер через payload,
    // и там перенос из localStorage был бы пропущен.
    if (import.meta.server) {
      if (fromCookie && !requestFilters.value.city) setRequestFilter({ city: fromCookie })
      return
    }
    if (restored.value) return
    restored.value = true
    if (fromCookie) {
      if (!requestFilters.value.city) setRequestFilter({ city: fromCookie })
      return
    }
    afterHydration(useNuxtApp(), () => {
      let stored: string | null = null
      try {
        stored = localStorage.getItem(STORAGE_KEY)
      } catch {
        return
      }
      const value = parseStoredCity(stored)
      if (!value) return
      cookie.value = value
      if (!requestFilters.value.city) setRequestFilter({ city: value })
    })
  }

  return { city, setCity, restore }
}
