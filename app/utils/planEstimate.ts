// Смета по плану в конструкторе (BuilderPlanEstimate*): тот же backend-расчёт,
// что и быстрый калькулятор (POST /api/v1/renovation-estimates), но с самим
// планом в запросе: пол/потолок/стены — из геометрии плана, двери/окна — из
// плана, если они нарисованы, иначе по нормам (см. remon-back
// renovationestimate.Calculate, result.basis).
import type { RenovationCondition, RenovationEstimateBasis, RenovationFinishLevel, RenovationPropertyType, RenovationWorkType } from '~/api/types'
import { isValidRenovationArea } from '~/utils/renovationEstimate'
import { isCustomizedPreset, QUICK_REPAIR_TYPES, QUICK_WORK_TYPES, type QuickRepairType } from '~/utils/quickEstimate'

export interface PlanEstimateOptions {
  propertyType: RenovationPropertyType
  repairType: QuickRepairType
  finishLevel: RenovationFinishLevel
  // Правки из "Уточнить параметры" калькулятора поверх пресета вида ремонта.
  // Нет поля — берётся пресет (см. REPAIR_PRESETS).
  condition?: RenovationCondition
  works?: RenovationWorkType[]
}

export const DEFAULT_PLAN_ESTIMATE_OPTIONS: PlanEstimateOptions = {
  propertyType: 'apartment',
  repairType: 'cosmetic',
  finishLevel: 'standard',
}

const PROPERTY_TYPES: readonly RenovationPropertyType[] = ['apartment', 'house']
const FINISH_LEVELS: readonly RenovationFinishLevel[] = ['economy', 'standard', 'premium']
const CONDITIONS: readonly RenovationCondition[] = ['shell', 'pre_finish', 'secondary', 'major_repair']

function pick<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  const v = Array.isArray(value) ? value[0] : value
  return typeof v === 'string' && (allowed as readonly string[]).includes(v) ? v as T : fallback
}

// ?type=&repair=&finish= — из калькулятора (те же параметры, что человек уже
// выбрал там). Мусор в query → значения по умолчанию, не ошибка.
// ?cond=&works=walls,floor — только если человек менял пресет. Неизвестные
// работы отбрасываются; пустой список (смета без работ не считается) — как
// будто параметра нет.
export function parsePlanEstimateQuery(query: Record<string, unknown>): PlanEstimateOptions {
  const options: PlanEstimateOptions = {
    propertyType: pick(query.type, PROPERTY_TYPES, DEFAULT_PLAN_ESTIMATE_OPTIONS.propertyType),
    repairType: pick(query.repair, QUICK_REPAIR_TYPES, DEFAULT_PLAN_ESTIMATE_OPTIONS.repairType),
    finishLevel: pick(query.finish, FINISH_LEVELS, DEFAULT_PLAN_ESTIMATE_OPTIONS.finishLevel),
  }
  const cond = Array.isArray(query.cond) ? query.cond[0] : query.cond
  if (typeof cond === 'string' && (CONDITIONS as readonly string[]).includes(cond)) options.condition = cond as RenovationCondition
  const rawWorks = Array.isArray(query.works) ? query.works[0] : query.works
  if (typeof rawWorks === 'string') {
    const listed = rawWorks.split(',')
    const works = QUICK_WORK_TYPES.filter(w => listed.includes(w))
    if (works.length > 0) options.works = works
  }
  return options
}

// condition/works попадают в ссылку только вместе и только когда отличаются
// от пресета: обычная ссылка остаётся короткой, а сброс к пресету в
// калькуляторе не тащит в конструктор старые правки.
export function planEstimateQuery(options: PlanEstimateOptions): Record<string, string> {
  const query: Record<string, string> = { type: options.propertyType, repair: options.repairType, finish: options.finishLevel }
  if (options.condition && options.works && options.works.length > 0
    && isCustomizedPreset(options.repairType, options.condition, options.works)) {
    query.cond = options.condition
    query.works = QUICK_WORK_TYPES.filter(w => options.works!.includes(w)).join(',')
  }
  return query
}

// Площадь пола плана → площадь для расчёта: округление до 0,1 м², null —
// план пуст или вне допустимого диапазона backend'а (1–1000 м²).
export function planEstimateArea(floorArea: number): number | null {
  const area = Math.round(floorArea * 10) / 10
  return isValidRenovationArea(area) ? area : null
}

export interface PlanEstimateBasisText {
  key: string
  params: Record<string, string | number>
  // Пояснение про двери/окна, взятые по нормам (на плане их нет), или null.
  estimatedKey: string | null
}

function formatM2(value: number): string {
  return value.toLocaleString('ru-RU', { maximumFractionDigits: 1 })
}

// Что показать под ценой: по каким замерам она посчитана. Без basis (старый
// backend) или по площади (план backend не принял) — "по площади комнат".
export function planEstimateBasisText(basis: RenovationEstimateBasis | null, planArea: number): PlanEstimateBasisText {
  if (!basis || basis.source !== 'plan') {
    return { key: 'builder.planEstimate.basis', params: { area: formatM2(planArea) }, estimatedKey: null }
  }
  let estimatedKey: string | null = null
  if (basis.doorsEstimated && basis.windowsEstimated) estimatedKey = 'builder.planEstimate.basisEstimatedBoth'
  else if (basis.doorsEstimated) estimatedKey = 'builder.planEstimate.basisEstimatedDoors'
  else if (basis.windowsEstimated) estimatedKey = 'builder.planEstimate.basisEstimatedWindows'
  return {
    key: 'builder.planEstimate.basisPlan',
    params: {
      floor: formatM2(basis.floorArea),
      walls: formatM2(basis.wallNetArea),
      doors: basis.doorCount,
      windows: basis.windowCount,
    },
    estimatedKey,
  }
}
