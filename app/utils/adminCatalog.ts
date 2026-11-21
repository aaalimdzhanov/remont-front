// Чистая логика админки каталога и тарифов: справочники значений, правила
// полей (зеркало remon-back internal/domain/catalogadmin — проверяем до
// отправки, но окончательное решение всегда за backend), разбор чисел из
// полей ввода, группы параметров сметы, разница "до/после" для журнала и
// текст ошибок. Без Vue — тестируется в vitest (env node).
import type { ApiError } from '~/api/types'
import type {
  AdminAuditEntity,
  AdminMaterialUnit,
  AdminMeasurementSource,
  AdminQuantityMode,
  AdminSurveyWork,
  AdminWorkUnit,
} from '~/api/adminTypes'

export const ADMIN_WORK_UNITS: readonly AdminWorkUnit[] = ['m2', 'm', 'pcs']
export const ADMIN_MATERIAL_UNITS: readonly AdminMaterialUnit[] = ['kg', 'l', 'm', 'm2', 'pcs']
export const ADMIN_MEASUREMENT_SOURCES: readonly AdminMeasurementSource[] = [
  'floor_area', 'ceiling_area', 'wall_net_area', 'door_count', 'window_count', 'fixed',
]
export const ADMIN_QUANTITY_MODES: readonly AdminQuantityMode[] = ['automatic', 'manual']
export const ADMIN_SURVEY_WORKS: readonly AdminSurveyWork[] = [
  'walls', 'floor', 'ceiling', 'electricity', 'plumbing', 'doors', 'other',
]

// Какие единицы допустимы для источника замера (measurement.Calculate на
// backend): площади — м², количества дверей/окон — шт, fixed — любая.
export function adminUnitsForSource(source: AdminMeasurementSource): readonly AdminWorkUnit[] {
  switch (source) {
    case 'floor_area':
    case 'ceiling_area':
    case 'wall_net_area':
      return ['m2']
    case 'door_count':
    case 'window_count':
      return ['pcs']
    case 'fixed':
      return ADMIN_WORK_UNITS
  }
}

// fixed не из чего посчитать автоматически — только ручной объём.
export function adminModesForSource(source: AdminMeasurementSource): readonly AdminQuantityMode[] {
  return source === 'fixed' ? ['manual'] : ADMIN_QUANTITY_MODES
}

export const ADMIN_SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/
export const ADMIN_CODE_RE = /^[a-z][a-z0-9_]*$/

const TRANSLIT: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l',
  м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh',
  щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: 'o', қ: 'q', ғ: 'g', ҳ: 'h',
}

// Подсказка slug/code из названия ("Покраска стен" → "pokraska-sten").
// separator '-' — slug, '_' — code материала.
export function adminSlugify(name: string, separator: '-' | '_' = '-'): string {
  const latin = [...name.toLowerCase()].map(ch => TRANSLIT[ch] ?? ch).join('')
  const parts = latin.split(/[^a-z0-9]+/).filter(Boolean)
  const joined = parts.join(separator)
  // code должен начинаться с буквы.
  return separator === '_' ? joined.replace(/^[0-9_]+/, '') : joined
}

// Целые сумы: допускаем пробелы-разделители ("25 000"). null — не число
// или не положительное целое.
export function parseAdminMoney(input: string): number | null {
  const s = input.replace(/[\s ]/g, '')
  if (!/^\d+$/.test(s)) return null
  const n = Number(s)
  return Number.isSafeInteger(n) && n > 0 ? n : null
}

// Число с не более чем 4 знаками после запятой (запятая или точка).
// null — пусто/не число/лишние знаки.
export function parseAdminDecimal(input: string): number | null {
  const s = input.trim().replace(',', '.')
  if (!/^\d+(\.\d{1,4})?$/.test(s)) return null
  const n = Number(s)
  return n <= 99_999_999.9999 ? n : null
}

// Значение в поле ввода: без хвостовых нулей, с запятой для ru/uz.
export function formatAdminDecimal(value: number): string {
  return String(Number(value.toFixed(4))).replace('.', ',')
}

export function formatAdminMoney(value: number): string {
  return new Intl.NumberFormat('ru-RU').format(value)
}

// ---- Валидация форм: поле → i18n-ключ ошибки ----

export type AdminFieldErrors = Record<string, string>

export function validateAdminCategory(f: { name: string, slug: string, sortOrder: string }): AdminFieldErrors {
  const e: AdminFieldErrors = {}
  if (!f.name.trim()) e.name = 'admin.validation.required'
  if (!ADMIN_SLUG_RE.test(f.slug)) e.slug = 'admin.validation.slug'
  if (!/^\d+$/.test(f.sortOrder.trim())) e.sortOrder = 'admin.validation.sortOrder'
  return e
}

export function validateAdminWorkType(f: {
  categoryId: string
  name: string
  slug: string
  unit: AdminWorkUnit
  measurementSource: AdminMeasurementSource
  quantityMode: AdminQuantityMode
  sortOrder: string
}): AdminFieldErrors {
  const e = validateAdminCategory(f)
  if (!f.categoryId) e.categoryId = 'admin.validation.required'
  if (!adminUnitsForSource(f.measurementSource).includes(f.unit)) e.unit = 'admin.validation.unitSource'
  if (!adminModesForSource(f.measurementSource).includes(f.quantityMode)) e.quantityMode = 'admin.validation.fixedManual'
  return e
}

export function validateAdminMaterial(f: { code: string, name: string, category: string }): AdminFieldErrors {
  const e: AdminFieldErrors = {}
  if (!ADMIN_CODE_RE.test(f.code)) e.code = 'admin.validation.code'
  if (!f.name.trim()) e.name = 'admin.validation.required'
  if (!f.category.trim()) e.category = 'admin.validation.required'
  return e
}

export function validateAdminPrice(f: { economy: string, standard: string, premium: string }): AdminFieldErrors {
  const e: AdminFieldErrors = {}
  for (const level of ['economy', 'standard', 'premium'] as const) {
    if (parseAdminMoney(f[level]) === null) e[level] = 'admin.validation.money'
  }
  return e
}

// Подсказка, а не ошибка: обычно эконом ≤ стандарт ≤ премиум.
export function isAdminPriceOrdered(p: { economy: number, standard: number, premium: number }): boolean {
  return p.economy <= p.standard && p.standard <= p.premium
}

export function validateAdminNorm(f: { workTypeId: string, materialId: string, consumption: string, wasteFactor: string }): AdminFieldErrors {
  const e: AdminFieldErrors = {}
  if (!f.workTypeId) e.workTypeId = 'admin.validation.required'
  if (!f.materialId) e.materialId = 'admin.validation.required'
  const c = parseAdminDecimal(f.consumption)
  if (c === null || c <= 0) e.consumption = 'admin.validation.positiveDecimal'
  const w = parseAdminDecimal(f.wasteFactor)
  if (w === null || w > 1) e.wasteFactor = 'admin.validation.wasteFactor'
  return e
}

// quantity_per_m2: обязателен (> 0) для ручных видов работ, null — для
// автоматических (правило PricingCatalog.Validate на backend).
export function validateAdminEstimateWork(
  f: { workTypeId: string, quantityPerM2: string },
  quantityMode: AdminQuantityMode | null,
): AdminFieldErrors {
  const e: AdminFieldErrors = {}
  if (!f.workTypeId) e.workTypeId = 'admin.validation.required'
  if (quantityMode === 'manual') {
    const q = parseAdminDecimal(f.quantityPerM2)
    if (q === null || q <= 0) e.quantityPerM2 = 'admin.validation.positiveDecimal'
  }
  return e
}

// ---- Параметры сметы ----

export interface AdminParameterGroup {
  id: 'condition' | 'property_type' | 'range' | 'norm'
  keys: string[]
}

// Порядок и состав — renovation_estimate_parameters (ParameterKeys на backend).
export const ADMIN_PARAMETER_GROUPS: readonly AdminParameterGroup[] = [
  { id: 'condition', keys: ['condition.shell', 'condition.pre_finish', 'condition.secondary', 'condition.major_repair'] },
  { id: 'property_type', keys: ['property_type.apartment', 'property_type.house'] },
  {
    id: 'range',
    keys: ['range.economy.low', 'range.economy.high', 'range.standard.low', 'range.standard.high', 'range.premium.low', 'range.premium.high'],
  },
  { id: 'norm', keys: ['norm.wall_area_per_m2', 'norm.door_count_per_m2', 'norm.window_count_per_m2'] },
]

// i18n-ключ подписи параметра: "range.economy.low" → admin.parameters.keys.range_economy_low.
export function adminParameterLabelKey(key: string): string {
  return `admin.parameters.keys.${key.replace(/\./g, '_')}`
}

// ---- Журнал ----

export interface AdminAuditChange {
  field: string
  before: unknown
  after: unknown
}

// password_hash — даже хеш пароля не показываем в журнале.
const AUDIT_IGNORED_FIELDS = new Set(['id', 'created_at', 'updated_at', 'password_hash'])

// Поля, которые изменились (для update), или все значимые поля строки (для
// create/delete — с другой стороны undefined).
export function adminAuditChanges(before: Record<string, unknown> | null, after: Record<string, unknown> | null): AdminAuditChange[] {
  const fields = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])
  const changes: AdminAuditChange[] = []
  for (const field of fields) {
    if (AUDIT_IGNORED_FIELDS.has(field)) continue
    const b = before?.[field]
    const a = after?.[field]
    if (before && after && JSON.stringify(b) === JSON.stringify(a)) continue
    changes.push({ field, before: b, after: a })
  }
  return changes
}

export function formatAdminAuditValue(value: unknown): string {
  if (value === undefined) return '—'
  if (value === null) return 'null'
  if (typeof value === 'string') return value
  return JSON.stringify(value)
}

// Название строки журнала. Строка цены/нормы/состава сметы своего имени не
// имеет — берём названия вида работ и материала по id из каталога (для
// цен entity_id — это id вида работ / материала, см. remon-back
// catalog_admin_repository.go). Не нашли — id.
export interface AdminAuditNames {
  workType: (id: string) => string | undefined
  material: (id: string) => string | undefined
}

export function adminAuditTitle(
  entry: { entity: AdminAuditEntity, entityId: string, before: Record<string, unknown> | null, after: Record<string, unknown> | null },
  names?: AdminAuditNames,
): string {
  const row = entry.after ?? entry.before ?? {}
  for (const field of ['name', 'code', 'key', 'title', 'phone']) {
    const v = row[field]
    if (typeof v === 'string' && v) return v
  }
  const str = (v: unknown) => (typeof v === 'string' ? v : '')
  const workType = (id: string) => names?.workType(id) ?? id
  const material = (id: string) => names?.material(id) ?? id
  switch (entry.entity) {
    case 'hero_banner':
      return [row.title_before_ru, row.title_accent_ru, row.title_after_ru].filter(v => typeof v === 'string' && v).join(' ') || entry.entityId
    case 'work_prices':
      return workType(entry.entityId)
    case 'material_prices':
      return material(entry.entityId)
    case 'work_materials':
      if (str(row.material_id) && str(row.work_type_id)) return `${material(str(row.material_id))} → ${workType(str(row.work_type_id))}`
      break
    case 'renovation_estimate_works':
      if (str(row.work_type_id)) return workType(str(row.work_type_id))
      break
  }
  return entry.entityId
}

export const ADMIN_AUDIT_ENTITIES: readonly AdminAuditEntity[] = [
  'work_categories', 'work_types', 'work_prices', 'materials', 'material_prices',
  'work_materials', 'renovation_estimate_works', 'renovation_estimate_parameters', 'slides', 'users', 'hero_banner',
]

// ---- Ошибки ----

const ADMIN_ERROR_KEYS: Record<string, string> = {
  pricing_catalog_broken: 'admin.errors.catalogBroken',
  work_category_already_exists: 'admin.errors.categoryExists',
  work_type_already_exists: 'admin.errors.workTypeExists',
  material_already_exists: 'admin.errors.materialExists',
  work_material_already_exists: 'admin.errors.normExists',
  estimate_work_already_exists: 'admin.errors.estimateWorkExists',
  work_category_not_found: 'admin.errors.notFound',
  work_type_not_found: 'admin.errors.notFound',
  material_not_found: 'admin.errors.notFound',
  work_material_not_found: 'admin.errors.notFound',
  estimate_work_not_found: 'admin.errors.notFound',
  estimate_parameter_not_found: 'admin.errors.notFound',
  slide_not_found: 'admin.errors.notFound',
  user_not_found: 'admin.errors.notFound',
  cannot_block_admin: 'admin.errors.cannotBlockAdmin',
  invalid_request: 'admin.errors.invalidRequest',
  invalid_multipart: 'admin.errors.invalidRequest',
  not_found: 'admin.errors.noAccess',
  password_change_required: 'errors.password_change_required',
}

// Текст ошибки сохранения: i18n-ключ + техническая деталь от backend.
// Для pricing_catalog_broken деталь — что именно сломалось бы ("work type X
// has no price"), её стоит показать администратору как есть.
export function adminErrorText(error: ApiError): { key: string | null, detail: string } {
  const key = ADMIN_ERROR_KEYS[error.code] ?? null
  if (!key) return { key: null, detail: error.message }
  const prefix = 'change would break the renovation pricing catalog: '
  const detail = error.code === 'pricing_catalog_broken' && error.message.startsWith(prefix)
    ? error.message.slice(prefix.length)
    : ['pricing_catalog_broken', 'invalid_request', 'invalid_multipart'].includes(error.code) ? error.message : ''
  return { key, detail }
}

// ---- Обзор: что требует внимания ----

export interface AdminCatalogIssues {
  // Активные виды работ из состава сметы без цены работы.
  workTypesWithoutPrice: { id: string, name: string }[]
  // Активные материалы из обязательных норм без цены.
  materialsWithoutPrice: { id: string, name: string }[]
  // Работы анкеты (стены, пол…), за которыми не закреплён ни один вид работ.
  surveyWorksWithoutTypes: AdminSurveyWork[]
}

export function adminCatalogIssues(c: {
  workTypes: { id: string, name: string, isActive: boolean, price: unknown }[]
  materials: { id: string, name: string, isActive: boolean, price: unknown }[]
  norms: { materialId: string, workTypeId: string, isRequired: boolean }[]
  estimateWorks: { surveyWork: AdminSurveyWork, workTypeId: string }[]
}): AdminCatalogIssues {
  const usedWorkTypes = new Set(c.estimateWorks.map(e => e.workTypeId))
  const usedMaterials = new Set(c.norms.filter(n => n.isRequired && usedWorkTypes.has(n.workTypeId)).map(n => n.materialId))
  const mappedSurvey = new Set(c.estimateWorks.map(e => e.surveyWork))
  return {
    workTypesWithoutPrice: c.workTypes
      .filter(w => w.isActive && !w.price && usedWorkTypes.has(w.id))
      .map(w => ({ id: w.id, name: w.name })),
    materialsWithoutPrice: c.materials
      .filter(m => m.isActive && !m.price && usedMaterials.has(m.id))
      .map(m => ({ id: m.id, name: m.name })),
    surveyWorksWithoutTypes: ADMIN_SURVEY_WORKS.filter(s => !mappedSurvey.has(s)),
  }
}
