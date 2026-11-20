// Состояние быстрого калькулятора (RenovationQuickEstimate.vue): один экран,
// цена пересчитывается сама при каждом изменении параметров — без кнопки
// "Рассчитать" и без шагов. Логика здесь, а не в SFC: компоненты в проекте
// не монтируются в тестах (vitest environment 'node').
//
// Не useState: состояние локально для одного экземпляра калькулятора (на
// /marketplace и на /renovation-estimate — два независимых экземпляра).
import { isApiError } from '~/api/client'
import { estimateRenovationCost } from '~/api/renovationEstimate'
import type {
  RenovationCondition,
  RenovationEstimateRequestDto,
  RenovationEstimateResult,
  RenovationFinishLevel,
  RenovationPropertyType,
  RenovationWorkType,
} from '~/api/types'
import type { BuildingDocument } from '~/types/building'
import { usePriceOverrides } from '~/composables/usePriceOverrides'
import {
  buildQuickEstimateRequest,
  isCustomizedPreset,
  presetFor,
  typicalArea,
  type QuickRepairType,
  type QuickRoomCount,
} from '~/utils/quickEstimate'

// Пауза после последнего изменения перед запросом: человек печатает площадь
// "6" → "60" — считать нужно один раз, для 60, а не для 6.
export const QUICK_ESTIMATE_DEBOUNCE_MS = 350

// План, который backend не принял (битый документ, отрицательная геометрия),
// не должен оставлять человека без цены: считаем ещё раз по одной площади.
const PLAN_REJECTED_CODES = new Set(['invalid_building', 'invalid_measurements'])

async function estimateWithAreaFallback(
  payload: RenovationEstimateRequestDto,
  signal: AbortSignal,
): Promise<RenovationEstimateResult> {
  try {
    return await estimateRenovationCost(payload, { signal })
  } catch (err) {
    if (!payload.building || signal.aborted || !isApiError(err) || !PLAN_REJECTED_CODES.has(err.code)) throw err
    const { building: _building, ...areaOnly } = payload
    return await estimateRenovationCost(areaOnly, { signal })
  }
}

export function useQuickEstimate(options: { debounceMs?: number, building?: () => BuildingDocument | null } = {}) {
  const debounceMs = options.debounceMs ?? QUICK_ESTIMATE_DEBOUNCE_MS

  const propertyType = ref<RenovationPropertyType>('apartment')
  const rooms = ref<QuickRoomCount>(2)
  const area = ref<number | null>(typicalArea('apartment', 2))
  // Пока человек сам не трогал площадь, она следует за типом жилья и числом
  // комнат. После ручного ввода — больше не перезаписывается.
  const areaEdited = ref(false)
  const repairType = ref<QuickRepairType>('cosmetic')
  const finishLevel = ref<RenovationFinishLevel>('standard')
  const condition = ref<RenovationCondition>(presetFor('cosmetic').condition)
  const works = ref<RenovationWorkType[]>(presetFor('cosmetic').works)

  // Свои цены клиента — общие для всех смет (localStorage); их правка
  // пересчитывает смету так же, как смена любого параметра.
  const priceOverrides = usePriceOverrides()

  const result = ref<RenovationEstimateResult | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)

  const request = computed(() => buildQuickEstimateRequest({
    propertyType: propertyType.value,
    area: area.value,
    condition: condition.value,
    finishLevel: finishLevel.value,
    works: works.value,
    building: options.building?.() ?? null,
    priceOverrides: priceOverrides.overrides.value,
  }))
  const isCustomized = computed(() => isCustomizedPreset(repairType.value, condition.value, works.value))

  function setPropertyType(value: RenovationPropertyType) {
    propertyType.value = value
    if (!areaEdited.value) area.value = typicalArea(value, rooms.value)
  }

  // Число комнат — это подсказка для площади, а не отдельный параметр
  // расчёта: выбор комнат ВСЕГДА подставляет типичную площадь (явное
  // действие человека), даже поверх вписанной вручную — иначе "выбрал 3, а
  // цена не изменилась" сбивает. Дальше площадь снова можно поправить.
  function setRooms(value: QuickRoomCount) {
    rooms.value = value
    area.value = typicalArea(propertyType.value, value)
    areaEdited.value = false
  }

  function setArea(value: number | null) {
    area.value = value
    areaEdited.value = true
  }

  // Смена типа ремонта сбрасывает ручные правки состояния/работ на пресет —
  // иначе "Капитальный" мог бы молча считаться без сантехники из-за
  // старой правки.
  function setRepairType(value: QuickRepairType) {
    repairType.value = value
    const preset = presetFor(value)
    condition.value = preset.condition
    works.value = preset.works
  }

  function toggleWork(value: RenovationWorkType) {
    works.value = works.value.includes(value)
      ? works.value.filter(w => w !== value)
      : [...works.value, value]
  }

  // Каждый запрос получает номер: ответ, пришедший после более нового
  // запроса, отбрасывается (даже если abort не успел его отменить).
  let seq = 0
  let timer: ReturnType<typeof setTimeout> | null = null
  let inflight: AbortController | null = null

  function cancelPending() {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
    inflight?.abort()
    inflight = null
  }

  async function recalculateNow(): Promise<void> {
    cancelPending()
    const payload = request.value
    const id = ++seq
    if (!payload) {
      // Невалидная форма — старую цену не показываем: она была бы для
      // других параметров.
      result.value = null
      loading.value = false
      error.value = null
      return
    }
    const controller = new AbortController()
    inflight = controller
    loading.value = true
    error.value = null
    try {
      const value = await estimateWithAreaFallback(payload, controller.signal)
      if (id !== seq) return
      result.value = value
    } catch (err) {
      if (id !== seq || controller.signal.aborted) return
      result.value = null
      error.value = isApiError(err) ? err.message : String(err)
    } finally {
      if (id === seq) {
        loading.value = false
        inflight = null
      }
    }
  }

  function scheduleRecalculate() {
    if (timer !== null) clearTimeout(timer)
    // Индикатор сразу, а не через debounce: цифра на экране уже не про
    // текущие параметры, это нужно видеть.
    loading.value = request.value !== null
    timer = setTimeout(() => {
      timer = null
      void recalculateNow()
    }, debounceMs)
  }

  // Сравниваем сериализованный запрос, а не отдельные поля: смена числа
  // комнат после ручного ввода площади не меняет запрос — и не должна
  // гонять backend.
  watch(() => JSON.stringify(request.value), (next, prev) => {
    if (next !== prev) scheduleRecalculate()
  })

  function dispose() {
    cancelPending()
    seq++
  }

  return {
    propertyType,
    rooms,
    area,
    areaEdited,
    repairType,
    finishLevel,
    condition,
    works,
    request,
    isCustomized,
    result,
    loading,
    error,
    setPropertyType,
    setRooms,
    setArea,
    setRepairType,
    toggleWork,
    priceOverrides,
    recalculateNow,
    dispose,
  }
}
