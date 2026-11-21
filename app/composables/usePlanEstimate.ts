// Смета по плану: useQuickEstimate (тот же debounce/abort/устаревшие ответы),
// у которого площадь не вводится, а всегда следует за площадью пола плана,
// и в запрос уходит сам план (building) — backend берёт из него реальные
// площади стен/пола и проёмы (result.basis). area остаётся в запросе: по нему
// фронт решает, можно ли считать (пустой план / вне 1–1000 м²).
// Один экземпляр на Builder (создаётся в Builder.vue и раздаётся через
// provide/inject строке итогов под планом и карточке в сайдбаре — у них
// общее состояние: выбранный вид ремонта, отделка, цена).
import type { InjectionKey } from 'vue'
import type { BuildingDocument } from '~/types/building'
import { useQuickEstimate } from '~/composables/useQuickEstimate'
import { planEstimateArea, type PlanEstimateOptions } from '~/utils/planEstimate'

export function usePlanEstimate(params: {
  floorArea: () => number
  building?: () => BuildingDocument | null
  initial: PlanEstimateOptions
  debounceMs?: number
}) {
  const estimate = useQuickEstimate({ debounceMs: params.debounceMs, building: params.building })
  estimate.setPropertyType(params.initial.propertyType)
  estimate.setRepairType(params.initial.repairType)
  estimate.finishLevel.value = params.initial.finishLevel
  // Правки состояния/работ из калькулятора — после setRepairType, который
  // сбрасывает их на пресет.
  if (params.initial.condition) estimate.condition.value = params.initial.condition
  if (params.initial.works) estimate.works.value = [...params.initial.works]

  // floorArea 0 (пустой план) → null → запрос не отправляется, цена скрыта.
  watch(params.floorArea, area => estimate.setArea(planEstimateArea(area)), { immediate: true })

  const planArea = computed(() => planEstimateArea(params.floorArea()))
  // План есть, но площадь вне 1–1000 м² (например, одна комната 0,5 × 1).
  const areaOutOfRange = computed(() => params.floorArea() > 0 && planArea.value === null)

  return { ...estimate, planArea, areaOutOfRange }
}

export type PlanEstimate = ReturnType<typeof usePlanEstimate>
export const PLAN_ESTIMATE_KEY: InjectionKey<PlanEstimate> = Symbol('plan-estimate')
