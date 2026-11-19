// Состояние админки каталога и тарифов: все таблицы грузятся один раз
// (каталог маленький — десятки строк) и делятся между страницами /admin/*
// через useState. Каждое сохранение — один запрос; при успехе строка
// заменяется в списке и перечитывается статус каталога (смета работает /
// 503). Ошибка возвращается вызывающей форме как ApiError, а не бросается:
// форма показывает её рядом с полями и остаётся открытой.
import {
  createAdminCategory,
  createAdminEstimateWork,
  createAdminMaterial,
  createAdminNorm,
  createAdminWorkType,
  deleteAdminEstimateWork,
  deleteAdminNorm,
  getAdminPricingStatus,
  listAdminAuditLog,
  listAdminCategories,
  listAdminEstimateWorks,
  listAdminMaterials,
  listAdminNorms,
  listAdminParameters,
  listAdminWorkTypes,
  putAdminMaterialPrice,
  putAdminWorkTypePrice,
  updateAdminCategory,
  updateAdminEstimateWork,
  updateAdminMaterial,
  updateAdminNorm,
  updateAdminParameter,
  updateAdminWorkType,
} from '~/api/admin'
import { isApiError, toApiError } from '~/api/client'
import type { ApiError } from '~/api/types'
import type {
  AdminAuditEntry,
  AdminCategory,
  AdminCategoryInput,
  AdminEstimateWork,
  AdminEstimateWorkInput,
  AdminMaterial,
  AdminMaterialInput,
  AdminNorm,
  AdminNormInput,
  AdminParameter,
  AdminPrice,
  AdminPricingStatus,
  AdminWorkType,
  AdminWorkTypeInput,
} from '~/api/adminTypes'

export const ADMIN_AUDIT_PAGE_SIZE = 50

function upsert<T extends { id: string }>(list: T[], item: T): T[] {
  const i = list.findIndex(x => x.id === item.id)
  if (i === -1) return [...list, item]
  const next = [...list]
  next[i] = item
  return next
}

function asApiError(err: unknown): ApiError {
  return isApiError(err) ? err : toApiError(err)
}

export function useAdminCatalog() {
  const categories = useState<AdminCategory[]>('admin-categories', () => [])
  const workTypes = useState<AdminWorkType[]>('admin-work-types', () => [])
  const materials = useState<AdminMaterial[]>('admin-materials', () => [])
  const norms = useState<AdminNorm[]>('admin-norms', () => [])
  const estimateWorks = useState<AdminEstimateWork[]>('admin-estimate-works', () => [])
  const parameters = useState<AdminParameter[]>('admin-parameters', () => [])
  const status = useState<AdminPricingStatus | null>('admin-status', () => null)
  const loaded = useState<boolean>('admin-loaded', () => false)
  const loading = useState<boolean>('admin-loading', () => false)
  const loadError = useState<ApiError | null>('admin-load-error', () => null)

  const audit = useState<AdminAuditEntry[]>('admin-audit', () => [])
  const auditLoading = useState<boolean>('admin-audit-loading', () => false)
  const auditHasMore = useState<boolean>('admin-audit-has-more', () => false)
  const auditError = useState<ApiError | null>('admin-audit-error', () => null)

  const categoryById = computed(() => new Map(categories.value.map(c => [c.id, c])))
  const workTypeById = computed(() => new Map(workTypes.value.map(w => [w.id, w])))
  const materialById = computed(() => new Map(materials.value.map(m => [m.id, m])))

  async function loadCatalog(force = false): Promise<void> {
    if (loading.value || (loaded.value && !force)) return
    loading.value = true
    loadError.value = null
    try {
      const [c, w, m, n, e, p, s] = await Promise.all([
        listAdminCategories(),
        listAdminWorkTypes(),
        listAdminMaterials(),
        listAdminNorms(),
        listAdminEstimateWorks(),
        listAdminParameters(),
        getAdminPricingStatus(),
      ])
      categories.value = c
      workTypes.value = w
      materials.value = m
      norms.value = n
      estimateWorks.value = e
      parameters.value = p
      status.value = s
      loaded.value = true
    } catch (err) {
      loadError.value = asApiError(err)
    } finally {
      loading.value = false
    }
  }

  async function refreshStatus(): Promise<void> {
    try {
      status.value = await getAdminPricingStatus()
    } catch {
      // Статус — подсказка; ошибка его чтения не должна ломать сохранение.
    }
  }

  // Общая обёртка записи: выполнить, применить результат, обновить статус.
  async function write<T>(action: () => Promise<T>, apply: (result: T) => void): Promise<ApiError | null> {
    try {
      apply(await action())
    } catch (err) {
      return asApiError(err)
    }
    await refreshStatus()
    return null
  }

  const saveCategory = (id: string | null, input: AdminCategoryInput) => write(
    () => (id ? updateAdminCategory(id, input) : createAdminCategory(input)),
    (c) => { categories.value = upsert(categories.value, c).sort((a, b) => a.sortOrder - b.sortOrder) },
  )

  const saveWorkType = (id: string | null, input: AdminWorkTypeInput) => write(
    () => (id ? updateAdminWorkType(id, input) : createAdminWorkType(input)),
    (w) => { workTypes.value = upsert(workTypes.value, w) },
  )

  const saveWorkTypePrice = (id: string, price: AdminPrice) => write(
    () => putAdminWorkTypePrice(id, price),
    (w) => { workTypes.value = upsert(workTypes.value, w) },
  )

  const saveMaterial = (id: string | null, input: AdminMaterialInput) => write(
    () => (id ? updateAdminMaterial(id, input) : createAdminMaterial(input)),
    (m) => { materials.value = upsert(materials.value, m) },
  )

  const saveMaterialPrice = (id: string, price: AdminPrice) => write(
    () => putAdminMaterialPrice(id, price),
    (m) => { materials.value = upsert(materials.value, m) },
  )

  const saveNorm = (id: string | null, input: AdminNormInput) => write(
    () => (id ? updateAdminNorm(id, input) : createAdminNorm(input)),
    (n) => { norms.value = upsert(norms.value, n) },
  )

  const removeNorm = (id: string) => write(
    () => deleteAdminNorm(id),
    () => { norms.value = norms.value.filter(n => n.id !== id) },
  )

  const saveEstimateWork = (id: string | null, input: AdminEstimateWorkInput) => write(
    () => (id ? updateAdminEstimateWork(id, input) : createAdminEstimateWork(input)),
    (e) => { estimateWorks.value = upsert(estimateWorks.value, e) },
  )

  const removeEstimateWork = (id: string) => write(
    () => deleteAdminEstimateWork(id),
    () => { estimateWorks.value = estimateWorks.value.filter(e => e.id !== id) },
  )

  const saveParameter = (key: string, value: number) => write(
    () => updateAdminParameter(key, value),
    (p) => { parameters.value = parameters.value.map(x => (x.key === p.key ? p : x)) },
  )

  // Журнал: страницами по ADMIN_AUDIT_PAGE_SIZE, новые сверху. more=true —
  // дописать следующую страницу к уже загруженным.
  async function loadAudit(more = false): Promise<void> {
    if (auditLoading.value) return
    auditLoading.value = true
    auditError.value = null
    try {
      const offset = more ? audit.value.length : 0
      const page = await listAdminAuditLog(ADMIN_AUDIT_PAGE_SIZE, offset)
      audit.value = more ? [...audit.value, ...page] : page
      auditHasMore.value = page.length === ADMIN_AUDIT_PAGE_SIZE
    } catch (err) {
      auditError.value = asApiError(err)
    } finally {
      auditLoading.value = false
    }
  }

  return {
    categories,
    workTypes,
    materials,
    norms,
    estimateWorks,
    parameters,
    status,
    loaded,
    loading,
    loadError,
    categoryById,
    workTypeById,
    materialById,
    loadCatalog,
    refreshStatus,
    saveCategory,
    saveWorkType,
    saveWorkTypePrice,
    saveMaterial,
    saveMaterialPrice,
    saveNorm,
    removeNorm,
    saveEstimateWork,
    removeEstimateWork,
    saveParameter,
    audit,
    auditLoading,
    auditHasMore,
    auditError,
    loadAudit,
  }
}
