// Быстрый калькулятор ("Квартира, 2 комнаты, ~60 м², косметический ремонт"
// → вилка цены). Чистые функции поверх того же backend-контракта
// POST /api/v1/renovation-estimates (5 полей, см. RenovationEstimateRequestDto)
// — backend не знает ни "комнат", ни "типа ремонта": это фронтовые
// упрощения, которые разворачиваются в существующие поля здесь.
import type {
  RenovationCondition,
  RenovationEstimateRequestDto,
  RenovationFinishLevel,
  RenovationPropertyType,
  RenovationWorkType,
} from '~/api/types'
import type { BuildingDocument } from '~/types/building'
import { priceOverridesRequest, type PriceOverrides } from '~/utils/priceOverrides'
import { isValidRenovationArea } from '~/utils/renovationEstimate'

// 4 = "4 и больше".
export const QUICK_ROOM_COUNTS = [1, 2, 3, 4] as const
export type QuickRoomCount = typeof QUICK_ROOM_COUNTS[number]

// Типичная общая площадь — только стартовое значение поля "Площадь", чтобы
// человек получил цену, ничего не измеряя. Он всегда может поправить цифру.
const TYPICAL_AREA_M2: Record<RenovationPropertyType, Record<QuickRoomCount, number>> = {
  apartment: { 1: 40, 2: 60, 3: 80, 4: 110 },
  house: { 1: 60, 2: 90, 3: 120, 4: 160 },
}

export function typicalArea(propertyType: RenovationPropertyType, rooms: QuickRoomCount): number {
  return TYPICAL_AREA_M2[propertyType][rooms]
}

export type QuickRepairType = 'cosmetic' | 'major' | 'newbuild'
export const QUICK_REPAIR_TYPES: readonly QuickRepairType[] = ['cosmetic', 'major', 'newbuild']

// Работы, которые калькулятор умеет показывать. 'other' намеренно нет (см.
// WORK_OPTIONS в прежнем wizard'е: на backend он сейчас означает демонтаж
// напольного покрытия, как "Другое" он вводил бы в заблуждение).
export const QUICK_WORK_TYPES: readonly RenovationWorkType[] = ['walls', 'floor', 'ceiling', 'electricity', 'plumbing', 'doors']

export interface RepairPreset {
  condition: RenovationCondition
  works: RenovationWorkType[]
}

// Тип ремонта → состояние жилья (множитель к работам на backend) + набор
// работ. Косметика — отделка без замены коммуникаций; капитальный — всё,
// включая электрику и сантехнику; "с нуля" — новостройка из черновой.
export const REPAIR_PRESETS: Record<QuickRepairType, RepairPreset> = {
  cosmetic: { condition: 'secondary', works: ['walls', 'floor', 'ceiling'] },
  major: { condition: 'major_repair', works: ['walls', 'floor', 'ceiling', 'electricity', 'plumbing', 'doors'] },
  newbuild: { condition: 'shell', works: ['walls', 'floor', 'ceiling', 'electricity', 'plumbing', 'doors'] },
}

export function presetFor(repairType: QuickRepairType): RepairPreset {
  const preset = REPAIR_PRESETS[repairType]
  return { condition: preset.condition, works: [...preset.works] }
}

// true — пользователь в "Уточнить параметры" поменял состояние или работы
// относительно выбранного типа ремонта (порядок работ не важен).
export function isCustomizedPreset(repairType: QuickRepairType, condition: RenovationCondition, works: readonly RenovationWorkType[]): boolean {
  const preset = REPAIR_PRESETS[repairType]
  if (preset.condition !== condition) return true
  if (preset.works.length !== works.length) return true
  return preset.works.some(w => !works.includes(w))
}

export interface QuickEstimateInput {
  propertyType: RenovationPropertyType
  area: number | null
  condition: RenovationCondition
  finishLevel: RenovationFinishLevel
  works: readonly RenovationWorkType[]
  // План конструктора: цена по его геометрии (см. RenovationEstimateRequestDto).
  // area всё равно обязателен — по нему фронт решает, можно ли считать.
  building?: BuildingDocument | null
  // Свои цены клиента (см. utils/priceOverrides.ts); пустые не отправляются.
  priceOverrides?: PriceOverrides | null
}

// null — запрос отправлять нельзя (площадь вне 1–1000 или не выбрано ни
// одной работы); UI показывает причину рядом с полем.
export function buildQuickEstimateRequest(input: QuickEstimateInput): RenovationEstimateRequestDto | null {
  if (!isValidRenovationArea(input.area)) return null
  if (input.works.length === 0) return null
  // Порядок работ — как в QUICK_WORK_TYPES, а не в порядке кликов: один и
  // тот же набор даёт один и тот же запрос (и не пересчитывается зря).
  const works = QUICK_WORK_TYPES.filter(w => input.works.includes(w))
  const overrides = input.priceOverrides ? priceOverridesRequest(input.priceOverrides) : undefined
  return {
    property_type: input.propertyType,
    area: input.area,
    condition: input.condition,
    finish_level: input.finishLevel,
    works,
    ...(input.building ? { building: input.building } : {}),
    ...(overrides ? { price_overrides: overrides } : {}),
  }
}
