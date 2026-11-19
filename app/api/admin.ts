// Типизированные методы Admin API (/api/v1/admin/*, см. remon-back
// internal/delivery/router.go и admin_catalog_handler.go). Все запросы —
// с Authorization; не-админ получает 404 not_found (backend прячет раздел).
// Любое изменение, которое сломало бы рабочую смету, backend отклоняет с
// 409 pricing_catalog_broken и ничего не сохраняет.
import { apiFetch } from './client'
import type {
  AdminAuditEntry,
  AdminAuditEntryDto,
  AdminCategory,
  AdminCategoryDto,
  AdminCategoryInput,
  AdminEstimateWork,
  AdminEstimateWorkDto,
  AdminEstimateWorkInput,
  AdminMaterial,
  AdminMaterialDto,
  AdminMaterialInput,
  AdminNorm,
  AdminNormDto,
  AdminNormInput,
  AdminParameter,
  AdminParameterDto,
  AdminPrice,
  AdminPriceDto,
  AdminPricingStatus,
  AdminPricingStatusDto,
  AdminWorkType,
  AdminWorkTypeDto,
  AdminWorkTypeInput,
} from './adminTypes'

const BASE = '/api/v1/admin'

function toPrice(dto: AdminPriceDto | null): AdminPrice | null {
  return dto ? { economy: dto.economy_price, standard: dto.standard_price, premium: dto.premium_price } : null
}

export function toAdminCategory(dto: AdminCategoryDto): AdminCategory {
  return { id: dto.id, name: dto.name, slug: dto.slug, sortOrder: dto.sort_order, isActive: dto.is_active, updatedAt: dto.updated_at }
}

export function toAdminWorkType(dto: AdminWorkTypeDto): AdminWorkType {
  return {
    id: dto.id,
    categoryId: dto.category_id,
    name: dto.name,
    slug: dto.slug,
    unit: dto.unit,
    measurementSource: dto.measurement_source,
    quantityMode: dto.quantity_mode,
    sortOrder: dto.sort_order,
    isActive: dto.is_active,
    price: toPrice(dto.price),
    updatedAt: dto.updated_at,
  }
}

export function toAdminMaterial(dto: AdminMaterialDto): AdminMaterial {
  return {
    id: dto.id,
    code: dto.code,
    name: dto.name,
    category: dto.category,
    unit: dto.unit,
    description: dto.description,
    isActive: dto.is_active,
    price: toPrice(dto.price),
    updatedAt: dto.updated_at,
  }
}

function toNorm(dto: AdminNormDto): AdminNorm {
  return {
    id: dto.id,
    workTypeId: dto.work_type_id,
    materialId: dto.material_id,
    consumption: dto.consumption,
    wasteFactor: dto.waste_factor,
    isRequired: dto.is_required,
    updatedAt: dto.updated_at,
  }
}

function toEstimateWork(dto: AdminEstimateWorkDto): AdminEstimateWork {
  return {
    id: dto.id,
    surveyWork: dto.survey_work,
    workTypeId: dto.work_type_id,
    quantityPerM2: dto.quantity_per_m2,
    requiresMaterials: dto.requires_materials,
    updatedAt: dto.updated_at,
  }
}

function toParameter(dto: AdminParameterDto): AdminParameter {
  return { key: dto.key, value: dto.value, description: dto.description, updatedAt: dto.updated_at }
}

function toAuditEntry(dto: AdminAuditEntryDto): AdminAuditEntry {
  return {
    id: dto.id,
    adminPhone: dto.admin_phone,
    entity: dto.entity,
    entityId: dto.entity_id,
    action: dto.action,
    before: dto.before,
    after: dto.after,
    createdAt: dto.created_at,
  }
}

function priceBody(p: AdminPrice) {
  return { economy_price: p.economy, standard_price: p.standard, premium_price: p.premium }
}

// ---- Категории ----

export async function listAdminCategories(): Promise<AdminCategory[]> {
  return (await apiFetch<AdminCategoryDto[]>(`${BASE}/work-categories`)).map(toAdminCategory)
}

function categoryBody(input: AdminCategoryInput) {
  return { name: input.name, slug: input.slug, sort_order: input.sortOrder, is_active: input.isActive }
}

export async function createAdminCategory(input: AdminCategoryInput): Promise<AdminCategory> {
  return toAdminCategory(await apiFetch<AdminCategoryDto>(`${BASE}/work-categories`, { method: 'POST', body: categoryBody(input) }))
}

export async function updateAdminCategory(id: string, input: AdminCategoryInput): Promise<AdminCategory> {
  return toAdminCategory(await apiFetch<AdminCategoryDto>(`${BASE}/work-categories/${id}`, { method: 'PUT', body: categoryBody(input) }))
}

// ---- Виды работ (с ценой работы за единицу) ----

export async function listAdminWorkTypes(): Promise<AdminWorkType[]> {
  return (await apiFetch<AdminWorkTypeDto[]>(`${BASE}/work-types`)).map(toAdminWorkType)
}

function workTypeBody(input: AdminWorkTypeInput) {
  return {
    category_id: input.categoryId,
    name: input.name,
    slug: input.slug,
    unit: input.unit,
    measurement_source: input.measurementSource,
    quantity_mode: input.quantityMode,
    sort_order: input.sortOrder,
    is_active: input.isActive,
  }
}

export async function createAdminWorkType(input: AdminWorkTypeInput): Promise<AdminWorkType> {
  return toAdminWorkType(await apiFetch<AdminWorkTypeDto>(`${BASE}/work-types`, { method: 'POST', body: workTypeBody(input) }))
}

export async function updateAdminWorkType(id: string, input: AdminWorkTypeInput): Promise<AdminWorkType> {
  return toAdminWorkType(await apiFetch<AdminWorkTypeDto>(`${BASE}/work-types/${id}`, { method: 'PUT', body: workTypeBody(input) }))
}

export async function putAdminWorkTypePrice(id: string, price: AdminPrice): Promise<AdminWorkType> {
  return toAdminWorkType(await apiFetch<AdminWorkTypeDto>(`${BASE}/work-types/${id}/price`, { method: 'PUT', body: priceBody(price) }))
}

// ---- Материалы (с ценой за единицу материала) ----

export async function listAdminMaterials(): Promise<AdminMaterial[]> {
  return (await apiFetch<AdminMaterialDto[]>(`${BASE}/materials`)).map(toAdminMaterial)
}

function materialBody(input: AdminMaterialInput) {
  return {
    code: input.code,
    name: input.name,
    category: input.category,
    unit: input.unit,
    description: input.description,
    is_active: input.isActive,
  }
}

export async function createAdminMaterial(input: AdminMaterialInput): Promise<AdminMaterial> {
  return toAdminMaterial(await apiFetch<AdminMaterialDto>(`${BASE}/materials`, { method: 'POST', body: materialBody(input) }))
}

export async function updateAdminMaterial(id: string, input: AdminMaterialInput): Promise<AdminMaterial> {
  return toAdminMaterial(await apiFetch<AdminMaterialDto>(`${BASE}/materials/${id}`, { method: 'PUT', body: materialBody(input) }))
}

export async function putAdminMaterialPrice(id: string, price: AdminPrice): Promise<AdminMaterial> {
  return toAdminMaterial(await apiFetch<AdminMaterialDto>(`${BASE}/materials/${id}/price`, { method: 'PUT', body: priceBody(price) }))
}

// ---- Нормы расхода материалов ----

export async function listAdminNorms(): Promise<AdminNorm[]> {
  return (await apiFetch<AdminNormDto[]>(`${BASE}/work-materials`)).map(toNorm)
}

function normBody(input: AdminNormInput) {
  return {
    work_type_id: input.workTypeId,
    material_id: input.materialId,
    consumption: input.consumption,
    waste_factor: input.wasteFactor,
    is_required: input.isRequired,
  }
}

export async function createAdminNorm(input: AdminNormInput): Promise<AdminNorm> {
  return toNorm(await apiFetch<AdminNormDto>(`${BASE}/work-materials`, { method: 'POST', body: normBody(input) }))
}

export async function updateAdminNorm(id: string, input: AdminNormInput): Promise<AdminNorm> {
  return toNorm(await apiFetch<AdminNormDto>(`${BASE}/work-materials/${id}`, { method: 'PUT', body: normBody(input) }))
}

export async function deleteAdminNorm(id: string): Promise<void> {
  await apiFetch<void>(`${BASE}/work-materials/${id}`, { method: 'DELETE' })
}

// ---- Состав работ сметы (survey work → виды работ) ----

export async function listAdminEstimateWorks(): Promise<AdminEstimateWork[]> {
  return (await apiFetch<AdminEstimateWorkDto[]>(`${BASE}/estimate-works`)).map(toEstimateWork)
}

function estimateWorkBody(input: AdminEstimateWorkInput) {
  return {
    survey_work: input.surveyWork,
    work_type_id: input.workTypeId,
    quantity_per_m2: input.quantityPerM2,
    requires_materials: input.requiresMaterials,
  }
}

export async function createAdminEstimateWork(input: AdminEstimateWorkInput): Promise<AdminEstimateWork> {
  return toEstimateWork(await apiFetch<AdminEstimateWorkDto>(`${BASE}/estimate-works`, { method: 'POST', body: estimateWorkBody(input) }))
}

export async function updateAdminEstimateWork(id: string, input: AdminEstimateWorkInput): Promise<AdminEstimateWork> {
  return toEstimateWork(await apiFetch<AdminEstimateWorkDto>(`${BASE}/estimate-works/${id}`, { method: 'PUT', body: estimateWorkBody(input) }))
}

export async function deleteAdminEstimateWork(id: string): Promise<void> {
  await apiFetch<void>(`${BASE}/estimate-works/${id}`, { method: 'DELETE' })
}

// ---- Параметры сметы (набор ключей фиксирован, меняются только значения) ----

export async function listAdminParameters(): Promise<AdminParameter[]> {
  return (await apiFetch<AdminParameterDto[]>(`${BASE}/estimate-parameters`)).map(toParameter)
}

export async function updateAdminParameter(key: string, value: number): Promise<AdminParameter> {
  return toParameter(await apiFetch<AdminParameterDto>(`${BASE}/estimate-parameters/${encodeURIComponent(key)}`, { method: 'PUT', body: { value } }))
}

// ---- Статус каталога и журнал ----

export async function getAdminPricingStatus(): Promise<AdminPricingStatus> {
  const dto = await apiFetch<AdminPricingStatusDto>(`${BASE}/estimate-pricing/status`)
  return { valid: dto.valid, problem: dto.problem ?? null }
}

export async function listAdminAuditLog(limit: number, offset: number): Promise<AdminAuditEntry[]> {
  return (await apiFetch<AdminAuditEntryDto[]>(`${BASE}/audit-log?limit=${limit}&offset=${offset}`)).map(toAuditEntry)
}
