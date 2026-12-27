// Страница «Детали заявки» (/projects/{id}/requests/{workId}): город,
// когда начать, материалы, комментарий и фото — перед публикацией черновика
// или для правки уже открытой заявки.
//
// Состояние живёт в экземпляре (обычные ref, не useState): страница одна,
// и уходя с неё, форма не должна переживать навигацию.
//
// Город хранится в проекте (а не в заявке) — backend берёт его оттуда. Его
// сохраняем через PUT проекта, но только если он изменился: PUT — полная
// замена, поэтому отправляем ровно тот Building JSON, что загрузили.
import type { ApiError, Location, MarketplaceRequest, Project, RequestMaterials, RequestPhoto, RequestStartPreference } from '~/api/types'
import { isApiError, toApiError } from '~/api/client'
import {
  deleteMarketplaceRequestPhoto,
  getMarketplaceRequestForWork,
  publishMarketplaceRequest,
  updateMarketplaceRequestDetails,
  uploadMarketplaceRequestPhoto,
} from '~/api/marketplace'
import { getProject, updateProject } from '~/api/projects'
import { listProjectWorks } from '~/api/projectWorks'
import { getWorkTypes } from '~/api/workCatalog'
import type { RequestPhotoProblem, RequestPublishField } from '~/utils/requestDetails'
import { missingForPublish, photosToUpload, requestPhotoProblem } from '~/utils/requestDetails'
import { compressImage } from '~/utils/imageCompress'

export type RequestDetailsPhase = 'loading' | 'ready' | 'not-found' | 'error'

export function useRequestDetails(projectId: string, workId: string) {
  const phase = ref<RequestDetailsPhase>('loading')
  const loadError = ref<ApiError | null>(null)

  const request = ref<MarketplaceRequest | null>(null)
  const project = ref<Project | null>(null)
  const workTitle = ref<string | null>(null)
  const roomName = ref<string | null>(null)

  const city = ref('')
  const district = ref('')
  const startPreference = ref<RequestStartPreference | null>(null)
  const materials = ref<RequestMaterials | null>(null)
  const description = ref('')
  const photos = ref<RequestPhoto[]>([])

  const isSaving = ref(false)
  const saveError = ref<ApiError | null>(null)
  // Ошибки по полям показываем только после попытки опубликовать — не
  // ругаемся на пустую форму, пока человек её заполняет.
  const showMissing = ref(false)
  const missing = computed<RequestPublishField[]>(() => missingForPublish({
    city: city.value,
    startPreference: startPreference.value,
    materials: materials.value,
  }))

  const uploadingCount = ref(0)
  const photoProblems = ref<RequestPhotoProblem[]>([])
  const photoError = ref<ApiError | null>(null)

  const isDraft = computed(() => request.value?.status === 'draft')
  const isEditable = computed(() => request.value?.status === 'draft' || request.value?.status === 'open')

  function applyRequest(mr: MarketplaceRequest) {
    request.value = mr
    startPreference.value = mr.startPreference
    materials.value = mr.materials
    description.value = mr.description
    photos.value = [...mr.photos]
  }

  async function load(): Promise<void> {
    phase.value = 'loading'
    loadError.value = null
    try {
      const [mr, p, works, workTypes] = await Promise.all([
        getMarketplaceRequestForWork(projectId, workId),
        getProject(projectId),
        listProjectWorks(projectId),
        // Название работы — вторично: если каталог не загрузился, страница
        // всё равно работает, просто без заголовка вида работ.
        getWorkTypes().catch(() => []),
      ])
      applyRequest(mr)
      project.value = p
      city.value = p.location?.city ?? ''
      district.value = p.location?.district ?? ''
      const work = works.find(w => w.id === workId)
      workTitle.value = work ? (workTypes.find(wt => wt.id === work.workTypeId)?.name ?? null) : null
      const room = work?.roomId ? p.building.building.rooms.find(r => r.id === work.roomId) : null
      roomName.value = room?.name ?? null
      phase.value = 'ready'
    } catch (err) {
      const apiErr = isApiError(err) ? err : toApiError(err)
      loadError.value = apiErr
      phase.value = apiErr.status === 404 ? 'not-found' : 'error'
    }
  }

  function currentLocation(): Location | null {
    return city.value.trim() ? { city: city.value, district: district.value } : null
  }

  async function saveLocationIfChanged(): Promise<void> {
    const p = project.value
    if (!p) return
    const next = currentLocation()
    if (JSON.stringify(next) === JSON.stringify(p.location ?? null)) return
    // Не стираем город, который уже есть, если поле очистили: публикации
    // без города не будет, а сохранение черновика не должно ломать проект.
    if (!next) return
    const updated = await updateProject(projectId, {
      name: p.name,
      status: p.status,
      building: p.building,
      location: next,
    })
    project.value = updated
  }

  async function saveAll(): Promise<MarketplaceRequest> {
    await saveLocationIfChanged()
    const updated = await updateMarketplaceRequestDetails(projectId, workId, {
      description: description.value.trim(),
      startPreference: startPreference.value,
      materials: materials.value,
    })
    request.value = { ...updated, photos: photos.value }
    return updated
  }

  // «Сохранить» (открытая заявка) и «Сохранить черновик».
  async function save(): Promise<boolean> {
    if (isSaving.value) return false
    isSaving.value = true
    saveError.value = null
    try {
      await saveAll()
      return true
    } catch (err) {
      saveError.value = isApiError(err) ? err : toApiError(err)
      return false
    } finally {
      isSaving.value = false
    }
  }

  // Публикация черновика: сохранить всё, затем draft → open. Возвращает
  // опубликованную заявку или null (не заполнено / ошибка).
  async function publish(): Promise<MarketplaceRequest | null> {
    if (isSaving.value) return null
    showMissing.value = true
    if (missing.value.length > 0) return null
    isSaving.value = true
    saveError.value = null
    try {
      await saveAll()
      const published = await publishMarketplaceRequest(projectId, workId)
      request.value = { ...published, photos: photos.value }
      return published
    } catch (err) {
      saveError.value = isApiError(err) ? err : toApiError(err)
      return null
    } finally {
      isSaving.value = false
    }
  }

  // Загружаем по одному: так каждое фото появляется сразу, а ошибка одного
  // (например, 415) не отменяет остальные. Лишние сверх лимита отбрасываем.
  async function addPhotos(files: readonly File[]): Promise<void> {
    photoProblems.value = []
    photoError.value = null
    const valid: File[] = []
    for (const original of files) {
      // Фото с телефона сначала сжимаем, иначе оно больше лимита в 10 МБ.
      const file = await compressImage(original)
      const problem = requestPhotoProblem(file)
      if (problem) photoProblems.value = [...photoProblems.value, problem]
      else valid.push(file)
    }
    const queue = photosToUpload(valid, photos.value.length + uploadingCount.value)
    for (const file of queue) {
      uploadingCount.value++
      try {
        const photo = await uploadMarketplaceRequestPhoto(projectId, workId, file)
        photos.value = [...photos.value, photo]
      } catch (err) {
        photoError.value = isApiError(err) ? err : toApiError(err)
      } finally {
        uploadingCount.value--
      }
    }
  }

  async function removePhoto(photoId: string): Promise<void> {
    photoError.value = null
    const before = photos.value
    photos.value = before.filter(p => p.id !== photoId)
    try {
      await deleteMarketplaceRequestPhoto(projectId, workId, photoId)
    } catch (err) {
      photos.value = before
      photoError.value = isApiError(err) ? err : toApiError(err)
    }
  }

  return {
    phase, loadError,
    request, workTitle, roomName, isDraft, isEditable,
    city, district, startPreference, materials, description, photos,
    isSaving, saveError, showMissing, missing,
    uploadingCount, photoProblems, photoError,
    load, save, publish, addPhotos, removePhoto,
  }
}
