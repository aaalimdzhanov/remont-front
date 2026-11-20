// POST /api/v1/renovation-estimates — публичный stateless-расчёт
// предварительной стоимости (см. app/api/types.ts, doc comment у
// RenovationEstimateResult). auth:false — тот же паттерн, что
// workCalculations.ts/workCatalog.ts: backend-эндпоинт не читает
// Authorization и ничего не сохраняет.
import { apiFetch } from './client'
import type { RenovationBreakdown, RenovationBreakdownDto, RenovationEstimateRequestDto, RenovationEstimateResult, RenovationEstimateResultDto } from './types'

function toBreakdown(dto: RenovationBreakdownDto): RenovationBreakdown {
  return {
    laborMultiplier: dto.labor_multiplier,
    spread: dto.spread,
    laborTotal: dto.labor_total,
    materialsTotal: dto.materials_total,
    total: dto.total,
    groups: dto.groups.map(g => ({ surveyWork: g.survey_work, laborTotal: g.labor_total, materialsTotal: g.materials_total, total: g.total })),
    labor: dto.labor.map(l => ({
      surveyWork: l.survey_work,
      workTypeId: l.work_type_id,
      name: l.work_type_name,
      quantity: l.quantity,
      unit: l.unit,
      unitPrice: l.unit_price,
      catalogUnitPrice: l.catalog_unit_price,
      priceOverridden: l.price_overridden,
      multiplier: l.multiplier,
      total: l.total,
    })),
    materials: dto.materials.map(m => ({
      materialId: m.material_id,
      name: m.name,
      quantity: m.quantity,
      unit: m.unit,
      unitPrice: m.unit_price,
      catalogUnitPrice: m.catalog_unit_price,
      priceOverridden: m.price_overridden,
      total: m.total,
      surveyWorks: m.survey_works,
    })),
    ignoredOverrides: { labor: dto.ignored_overrides?.labor ?? [], materials: dto.ignored_overrides?.materials ?? [] },
  }
}

function toRenovationEstimateResult(dto: RenovationEstimateResultDto): RenovationEstimateResult {
  return {
    minAmount: dto.min_amount,
    maxAmount: dto.max_amount,
    currency: dto.currency,
    minAmountPerM2: dto.min_amount_per_m2,
    maxAmountPerM2: dto.max_amount_per_m2,
    labor: { minAmount: dto.labor.min_amount, maxAmount: dto.labor.max_amount },
    materials: { minAmount: dto.materials.min_amount, maxAmount: dto.materials.max_amount },
    estimateVersion: dto.estimate_version,
    basis: dto.basis
      ? {
          source: dto.basis.source,
          floorArea: dto.basis.floor_area,
          wallNetArea: dto.basis.wall_net_area,
          doorCount: dto.basis.door_count,
          windowCount: dto.basis.window_count,
          doorsEstimated: dto.basis.doors_estimated,
          windowsEstimated: dto.basis.windows_estimated,
        }
      : null,
    breakdown: dto.breakdown ? toBreakdown(dto.breakdown) : null,
  }
}

export async function estimateRenovationCost(
  payload: RenovationEstimateRequestDto,
  options: { signal?: AbortSignal } = {},
): Promise<RenovationEstimateResult> {
  const dto = await apiFetch<RenovationEstimateResultDto>('/api/v1/renovation-estimates', {
    method: 'POST',
    body: payload,
    signal: options.signal,
    auth: false,
  })
  return toRenovationEstimateResult(dto)
}
