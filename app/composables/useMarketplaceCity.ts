// Город на главной (/marketplace) — один выбор в шапке (AppLocationSwitch)
// для вкладок «Заявки» и «Мастера». Хранится в requestFilters.city
// (useMarketplace) — фильтр заявок уже умеет по нему фильтровать, мастера
// фильтруются тем же значением (filterContractorsByCity). Запоминается в
// localStorage: при следующем заходе город выбирать заново не нужно.
//
// null — весь Узбекистан. Значения — канонические RU-строки из
// LOCATION_CITIES (не зависят от языка интерфейса).
import { LOCATION_CITIES } from '~/utils/location'

const STORAGE_KEY = 'marketplace-city'

export function parseStoredCity(value: string | null): string | null {
  return value && LOCATION_CITIES.includes(value) ? value : null
}

export function useMarketplaceCity() {
  const { requestFilters, setRequestFilter } = useMarketplace()
  const restored = useState<boolean>('marketplace-city-restored', () => false)

  const city = computed(() => requestFilters.value.city)

  function setCity(value: string | null) {
    const next = parseStoredCity(value)
    setRequestFilter({ city: next })
    try {
      if (next) localStorage.setItem(STORAGE_KEY, next)
      else localStorage.removeItem(STORAGE_KEY)
    } catch {
      // приватный режим / storage запрещён — просто не запоминаем
    }
  }

  // Только на клиенте и после монтирования (иначе расхождение с SSR-
  // разметкой). Один раз за сессию: дальше состояние живёт в useState.
  function restore() {
    if (restored.value || typeof window === 'undefined') return
    restored.value = true
    let stored: string | null = null
    try {
      stored = localStorage.getItem(STORAGE_KEY)
    } catch {
      return
    }
    const value = parseStoredCity(stored)
    if (value && !requestFilters.value.city) setRequestFilter({ city: value })
  }

  return { city, setCity, restore }
}
