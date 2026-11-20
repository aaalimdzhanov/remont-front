// Свои цены клиента за единицу (работа — по id вида работ, материал — по id
// материала) поверх цен каталога. Уходят в запрос сметы как price_overrides,
// пересчитывает backend по той же формуле. Хранятся только в браузере
// (localStorage) — каталог и чужие сметы не меняются. Плюс группировка
// breakdown для показа "из чего сложилась цена".
import type {
  RenovationBreakdown,
  RenovationLaborLine,
  RenovationPriceOverridesDto,
  RenovationWorkType,
} from '~/api/types'

export type PriceOverrideKind = 'labor' | 'materials'

export interface PriceOverrides {
  labor: Record<string, number>
  materials: Record<string, number>
}

// Пределы backend (domain/renovationestimate PriceOverrides).
export const PRICE_OVERRIDE_MAX = 10_000_000_000
export const PRICE_OVERRIDES_MAX_COUNT = 200
export const PRICE_OVERRIDES_STORAGE_KEY = 'remont.estimatePriceOverrides'

export function emptyPriceOverrides(): PriceOverrides {
  return { labor: {}, materials: {} }
}

// "25 000" → 25000; null — не целое число в пределах 1…PRICE_OVERRIDE_MAX.
export function parseOverridePrice(input: string): number | null {
  const s = input.replace(/[\s ]/g, '')
  if (!/^\d+$/.test(s)) return null
  const n = Number(s)
  return n >= 1 && n <= PRICE_OVERRIDE_MAX ? n : null
}

export function priceOverridesCount(o: PriceOverrides): number {
  return Object.keys(o.labor).length + Object.keys(o.materials).length
}

// Новая цена позиции. price === null или равна цене каталога — своя цена
// снимается (держать "свою" цену, совпадающую с нашей, незачем). Сверх
// лимита записей новая цена не добавляется (возвращается тот же объект).
export function withPriceOverride(
  o: PriceOverrides,
  kind: PriceOverrideKind,
  id: string,
  price: number | null,
  catalogPrice: number,
): PriceOverrides {
  const next: PriceOverrides = { labor: { ...o.labor }, materials: { ...o.materials } }
  if (price === null || price === catalogPrice) {
    delete next[kind][id]
    return next
  }
  if (!(id in o[kind]) && priceOverridesCount(o) >= PRICE_OVERRIDES_MAX_COUNT) return o
  next[kind][id] = price
  return next
}

// Для запроса: пустые части не отправляем, без своих цен — undefined.
export function priceOverridesRequest(o: PriceOverrides): RenovationPriceOverridesDto | undefined {
  const labor = Object.keys(o.labor).length ? o.labor : undefined
  const materials = Object.keys(o.materials).length ? o.materials : undefined
  if (!labor && !materials) return undefined
  return { ...(labor ? { labor } : {}), ...(materials ? { materials } : {}) }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Из хранилища — только то, что backend примет: UUID-ключи и целые цены в
// пределах. Всё остальное (старый формат, ручная правка) отбрасывается.
export function sanitizePriceOverrides(raw: unknown): PriceOverrides {
  const out = emptyPriceOverrides()
  if (!raw || typeof raw !== 'object') return out
  for (const kind of ['labor', 'materials'] as const) {
    const part = (raw as Record<string, unknown>)[kind]
    if (!part || typeof part !== 'object') continue
    for (const [id, v] of Object.entries(part as Record<string, unknown>)) {
      if (priceOverridesCount(out) >= PRICE_OVERRIDES_MAX_COUNT) return out
      if (UUID_RE.test(id) && typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= PRICE_OVERRIDE_MAX) out[kind][id] = v
    }
  }
  return out
}

export function loadPriceOverrides(storage: Pick<Storage, 'getItem'> | null): PriceOverrides {
  try {
    const raw = storage?.getItem(PRICE_OVERRIDES_STORAGE_KEY)
    return raw ? sanitizePriceOverrides(JSON.parse(raw)) : emptyPriceOverrides()
  } catch {
    return emptyPriceOverrides()
  }
}

export function savePriceOverrides(storage: Pick<Storage, 'setItem' | 'removeItem'> | null, o: PriceOverrides): void {
  try {
    if (priceOverridesCount(o) === 0) storage?.removeItem(PRICE_OVERRIDES_STORAGE_KEY)
    else storage?.setItem(PRICE_OVERRIDES_STORAGE_KEY, JSON.stringify(o))
  } catch {
    // Приватный режим / переполнение — свои цены просто не переживут перезагрузку.
  }
}

// ---- Показ разбивки ----

export interface BreakdownGroupView {
  surveyWork: RenovationWorkType
  laborTotal: number
  materialsTotal: number
  total: number
  labor: RenovationLaborLine[]
}

// Группы анкеты (в порядке backend) со своими строками работ. Материалы
// показываются общим списком: один материал бывает в нескольких группах.
export function breakdownGroups(b: RenovationBreakdown): BreakdownGroupView[] {
  return b.groups.map(g => ({ ...g, labor: b.labor.filter(l => l.surveyWork === g.surveyWork) }))
}

// Сколько позиций ЭТОЙ сметы посчитано по своим ценам.
export function appliedOverridesCount(b: RenovationBreakdown): number {
  return b.labor.filter(l => l.priceOverridden).length + b.materials.filter(m => m.priceOverridden).length
}

function localeTag(locale: string): string {
  return locale === 'uz' ? 'uz-UZ' : 'ru-RU'
}

// Точная сумма с разделителями: "2 602 875".
export function formatSum(amount: number, locale = 'ru'): string {
  return new Intl.NumberFormat(localeTag(locale), { maximumFractionDigits: 0 }).format(amount)
}

// Объём: до 2 знаков, без хвостовых нулей ("94,65", "4").
export function formatQuantity(quantity: number, locale = 'ru'): string {
  return new Intl.NumberFormat(localeTag(locale), { maximumFractionDigits: 2 }).format(quantity)
}
