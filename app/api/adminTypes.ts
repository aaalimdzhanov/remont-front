import type { SlideAudience } from './slides'
// Типы Admin API (/api/v1/admin/*, см. remon-back
// internal/delivery/handler/admin_catalog_dto.go). Отдельный файл, а не
// types.ts: это внутренний раздел, остальному приложению он не нужен.
// Деньги — целые сумы (UZS). Дробные значения (consumption, waste_factor,
// quantity_per_m2, value параметра) — JSON number, не больше 4 знаков после
// запятой.

export type AdminWorkUnit = 'm2' | 'm' | 'pcs'
export type AdminMaterialUnit = 'kg' | 'l' | 'm' | 'm2' | 'pcs'
export type AdminMeasurementSource = 'floor_area' | 'ceiling_area' | 'wall_net_area' | 'door_count' | 'window_count' | 'fixed'
export type AdminQuantityMode = 'automatic' | 'manual'
export type AdminSurveyWork = 'walls' | 'floor' | 'ceiling' | 'electricity' | 'plumbing' | 'doors' | 'other'
export type AdminAuditEntity = 'work_categories' | 'work_types' | 'work_prices' | 'materials' | 'material_prices'
  | 'work_materials' | 'renovation_estimate_works' | 'renovation_estimate_parameters' | 'slides' | 'users' | 'hero_banner'
export type AdminAuditAction = 'create' | 'update' | 'delete'

// ---- DTO (snake_case, ровно как отдаёт backend) ----

export interface AdminPriceDto {
  economy_price: number
  standard_price: number
  premium_price: number
  currency?: string
}

export interface AdminCategoryDto {
  id: string
  name: string
  slug: string
  sort_order: number
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface AdminWorkTypeDto {
  id: string
  category_id: string
  name: string
  slug: string
  unit: AdminWorkUnit
  measurement_source: AdminMeasurementSource
  quantity_mode: AdminQuantityMode
  sort_order: number
  is_active: boolean
  price: AdminPriceDto | null
  created_at: string
  updated_at: string
}

export interface AdminMaterialDto {
  id: string
  code: string
  name: string
  category: string
  unit: AdminMaterialUnit
  description: string | null
  is_active: boolean
  price: AdminPriceDto | null
  created_at: string
  updated_at: string
}

export interface AdminNormDto {
  id: string
  work_type_id: string
  material_id: string
  consumption: number
  waste_factor: number
  is_required: boolean
  created_at: string
  updated_at: string
}

export interface AdminEstimateWorkDto {
  id: string
  survey_work: AdminSurveyWork
  work_type_id: string
  quantity_per_m2: number | null
  requires_materials: boolean
  created_at: string
  updated_at: string
}

export interface AdminParameterDto {
  key: string
  value: number
  description: string | null
  updated_at: string
}

export interface AdminPricingStatusDto {
  valid: boolean
  problem: string | null
}

export interface AdminAuditEntryDto {
  id: string
  admin_user_id: string
  admin_phone: string
  entity: AdminAuditEntity
  entity_id: string
  action: AdminAuditAction
  before: Record<string, unknown> | null
  after: Record<string, unknown> | null
  created_at: string
}

// ---- Нормализованные формы (camelCase) ----

export interface AdminPrice {
  economy: number
  standard: number
  premium: number
}

export interface AdminCategory {
  id: string
  name: string
  slug: string
  sortOrder: number
  isActive: boolean
  updatedAt: string
}

export interface AdminWorkType {
  id: string
  categoryId: string
  name: string
  slug: string
  unit: AdminWorkUnit
  measurementSource: AdminMeasurementSource
  quantityMode: AdminQuantityMode
  sortOrder: number
  isActive: boolean
  price: AdminPrice | null
  updatedAt: string
}

export interface AdminMaterial {
  id: string
  code: string
  name: string
  category: string
  unit: AdminMaterialUnit
  description: string | null
  isActive: boolean
  price: AdminPrice | null
  updatedAt: string
}

export interface AdminNorm {
  id: string
  workTypeId: string
  materialId: string
  consumption: number
  wasteFactor: number
  isRequired: boolean
  updatedAt: string
}

export interface AdminEstimateWork {
  id: string
  surveyWork: AdminSurveyWork
  workTypeId: string
  quantityPerM2: number | null
  requiresMaterials: boolean
  updatedAt: string
}

export interface AdminParameter {
  key: string
  value: number
  description: string | null
  updatedAt: string
}

export interface AdminPricingStatus {
  valid: boolean
  problem: string | null
}

export interface AdminAuditEntry {
  id: string
  adminPhone: string
  entity: AdminAuditEntity
  entityId: string
  action: AdminAuditAction
  before: Record<string, unknown> | null
  after: Record<string, unknown> | null
  createdAt: string
}

// ---- Входные данные форм (camelCase → backend snake_case в admin.ts) ----

export interface AdminCategoryInput {
  name: string
  slug: string
  sortOrder: number
  isActive: boolean
}

export interface AdminWorkTypeInput {
  categoryId: string
  name: string
  slug: string
  unit: AdminWorkUnit
  measurementSource: AdminMeasurementSource
  quantityMode: AdminQuantityMode
  sortOrder: number
  isActive: boolean
}

export interface AdminMaterialInput {
  code: string
  name: string
  category: string
  unit: AdminMaterialUnit
  description: string | null
  isActive: boolean
}

export interface AdminNormInput {
  workTypeId: string
  materialId: string
  consumption: number
  wasteFactor: number
  isRequired: boolean
}

export interface AdminEstimateWorkInput {
  surveyWork: AdminSurveyWork
  workTypeId: string
  quantityPerM2: number | null
  requiresMaterials: boolean
}

// ---- Слайдер главной (/api/v1/admin/slides, см. remon-back slide_handler.go) ----

export interface AdminSlideDto {
  id: string
  image_url: string
  mobile_image_url: string | null
  title_ru: string | null
  title_uz: string | null
  subtitle_ru: string | null
  subtitle_uz: string | null
  link_url: string | null
  audiences: SlideAudience[]
  sort_order: number
  is_active: boolean
  starts_at: string | null
  ends_at: string | null
  visible_now: boolean
  created_at: string
  updated_at: string
}

export interface AdminSlide {
  id: string
  imageUrl: string
  mobileImageUrl: string | null
  titleRu: string | null
  titleUz: string | null
  subtitleRu: string | null
  subtitleUz: string | null
  linkUrl: string | null
  audiences: SlideAudience[]
  sortOrder: number
  isActive: boolean
  startsAt: string | null
  endsAt: string | null
  // Показывается ли публично прямо сейчас (считает backend).
  visibleNow: boolean
  updatedAt: string
}

// Все редактируемые поля слайда (PUT — полная замена; null очищает).
export interface AdminSlideFields {
  titleRu: string | null
  titleUz: string | null
  subtitleRu: string | null
  subtitleUz: string | null
  linkUrl: string | null
  // Непустой список; в PUT обязателен (backend отвечает 400 на []).
  audiences: SlideAudience[]
  sortOrder: number
  isActive: boolean
  startsAt: string | null
  endsAt: string | null
}

// ---- Пользователи и статистика (/api/v1/admin/users, /api/v1/admin/stats,
// см. remon-back admin_user_handler.go) ----

export interface AdminUserDto {
  id: string
  phone: string
  role: 'user' | 'admin'
  has_password: boolean
  password_change_required: boolean
  is_contractor: boolean
  contractor_id: string | null
  blocked: boolean
  blocked_at: string | null
  blocked_reason: string | null
  created_at: string
  updated_at: string
}

export interface AdminUser {
  id: string
  phone: string
  role: 'user' | 'admin'
  hasPassword: boolean
  passwordChangeRequired: boolean
  contractorId: string | null
  blocked: boolean
  blockedAt: string | null
  blockedReason: string | null
  createdAt: string
}

export interface AdminUserPageDto {
  items: AdminUserDto[]
  total: number
  limit: number
  offset: number
}

export interface AdminUserPage {
  items: AdminUser[]
  total: number
  limit: number
  offset: number
}

// blocked: null — все; true — только заблокированные; false — только активные.
export interface AdminUserFilter {
  phone: string
  blocked: boolean | null
  limit: number
  offset: number
}

export interface AdminStatsDto {
  generated_at: string
  time_zone: string
  users: { total: number, admins: number, blocked: number, new_24h: number, new_7d: number, new_30d: number }
  contractors: { total: number, publicly_visible: number }
  marketplace: {
    requests: Record<string, number>
    offers: Record<string, number>
    orders: Record<string, number>
    reviews: number
  }
  registrations_by_day: { date: string, count: number }[]
}

export interface AdminStats {
  generatedAt: string
  timeZone: string
  users: { total: number, admins: number, blocked: number, new24h: number, new7d: number, new30d: number }
  contractors: { total: number, publiclyVisible: number }
  marketplace: {
    requests: Record<string, number>
    offers: Record<string, number>
    orders: Record<string, number>
    reviews: number
  }
  registrationsByDay: { date: string, count: number }[]
}

// ---- Баннер первого экрана (/api/v1/hero-banner, /api/v1/admin/hero-banner,
// см. remon-back hero_banner_handler.go) ----

export type HeroBannerLang = 'ru' | 'uz'
export const HERO_BANNER_ICONS = ['calculator', 'cube-3d', 'star', 'hammer', 'coins', 'check', 'home'] as const
export type HeroBannerIcon = typeof HERO_BANNER_ICONS[number]

export interface HeroBannerTitleParts {
  before: string
  accent: string
  after: string
}

export interface HeroBannerText {
  ru: string
  uz: string
}

export interface HeroBannerPoint {
  icon: HeroBannerIcon
  text: HeroBannerText
}

// Публичный баннер (оба языка сразу). image/mobileImage null — встроенное фото.
export interface HeroBanner {
  title: Record<HeroBannerLang, HeroBannerTitleParts>
  subtitle: { ru: string | null, uz: string | null } | null
  points: HeroBannerPoint[]
  cta: HeroBannerText
  imageUrl: string | null
  mobileImageUrl: string | null
}

export interface AdminHeroBanner extends HeroBanner {
  isActive: boolean
  updatedAt: string
}

export interface HeroBannerDto {
  title: Record<HeroBannerLang, HeroBannerTitleParts>
  subtitle: { ru: string | null, uz: string | null } | null
  points: { icon: HeroBannerIcon, text: HeroBannerText }[]
  cta: HeroBannerText
  image_url: string | null
  mobile_image_url: string | null
}

export interface AdminHeroBannerDto extends HeroBannerDto {
  is_active: boolean
  updated_at: string
}

// PUT — полная замена текстов, пунктов и is_active (фото не трогает).
export interface HeroBannerContentInput {
  title: Record<HeroBannerLang, HeroBannerTitleParts>
  subtitle: { ru: string | null, uz: string | null }
  points: HeroBannerPoint[]
  cta: HeroBannerText
  isActive: boolean
}
