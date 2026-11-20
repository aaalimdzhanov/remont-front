// Свои цены клиента — общее состояние всех смет на странице (быстрый
// калькулятор, смета по плану), синхронизированное с localStorage: цена,
// введённая в калькуляторе, действует и в конструкторе.
import {
  emptyPriceOverrides,
  loadPriceOverrides,
  priceOverridesCount,
  savePriceOverrides,
  withPriceOverride,
  type PriceOverrideKind,
  type PriceOverrides,
} from '~/utils/priceOverrides'

function browserStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null
  } catch {
    return null
  }
}

export function usePriceOverrides() {
  const overrides = useState<PriceOverrides>('estimate-price-overrides', () => emptyPriceOverrides())
  const loaded = useState<boolean>('estimate-price-overrides-loaded', () => false)

  if (!loaded.value && browserStorage()) {
    loaded.value = true
    overrides.value = loadPriceOverrides(browserStorage())
  }

  function commit(next: PriceOverrides) {
    overrides.value = next
    savePriceOverrides(browserStorage(), next)
  }

  function setPrice(kind: PriceOverrideKind, id: string, price: number | null, catalogPrice: number) {
    commit(withPriceOverride(overrides.value, kind, id, price, catalogPrice))
  }

  function resetAll() {
    commit(emptyPriceOverrides())
  }

  const count = computed(() => priceOverridesCount(overrides.value))

  return { overrides, count, setPrice, resetAll }
}
