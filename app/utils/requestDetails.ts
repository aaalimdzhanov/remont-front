// Детали заявки: что клиент пишет мастеру сверх вида работы и объёма
// (см. api/types.ts RequestDetails). Чистые функции — их тестирует
// tests/utils/requestDetails.test.ts; страница /projects/{id}/requests/{workId}
// и карточки заявок только вызывают их.
import type { RequestMaterials, RequestStartPreference } from '~/api/types'

type Translate = (key: string, params?: Record<string, unknown>) => string

export const START_PREFERENCES: readonly RequestStartPreference[] = ['asap', 'within_month', 'flexible']
export const REQUEST_MATERIALS: readonly RequestMaterials[] = ['client', 'contractor', 'discuss']

// Совпадают с ограничениями backend (domain/marketplacerequest/details.go,
// handler maxRequestPhotoBytes) — фронт проверяет раньше, чтобы не
// гонять 10-мегабайтный файл ради ответа 413.
export const MAX_REQUEST_DESCRIPTION = 1000
export const MAX_REQUEST_PHOTOS = 5
export const MAX_REQUEST_PHOTO_BYTES = 10 * 1024 * 1024
export const REQUEST_PHOTO_TYPES: readonly string[] = ['image/jpeg', 'image/png', 'image/webp']

export function startPreferenceLabel(value: RequestStartPreference, t: Translate): string {
  return t(`requestDetails.start.${value}`)
}

export function materialsLabel(value: RequestMaterials, t: Translate): string {
  return t(`requestDetails.materials.${value}`)
}

// «Дом · Гостиная» / «Квартира» / «Гостиная» / null. Неизвестный тип
// здания (backend может прислать новый) не показываем, а не выдумываем.
export function requestObjectSummary(objectType: string | null, roomName: string | null, t: Translate): string | null {
  const parts: string[] = []
  if (objectType === 'house' || objectType === 'apartment') parts.push(t(`requestDetails.objectType.${objectType}`))
  const room = roomName?.trim()
  if (room) parts.push(room)
  return parts.length ? parts.join(' · ') : null
}

export type RequestPublishField = 'city' | 'startPreference' | 'materials'

// Что не заполнено для публикации — в порядке полей на странице. Пустой
// массив — можно публиковать (тот же набор, что проверяет backend:
// 422 location_required / details_required).
export function missingForPublish(input: {
  city: string
  startPreference: RequestStartPreference | null
  materials: RequestMaterials | null
}): RequestPublishField[] {
  const missing: RequestPublishField[] = []
  if (!input.city.trim()) missing.push('city')
  if (!input.startPreference) missing.push('startPreference')
  if (!input.materials) missing.push('materials')
  return missing
}

export type RequestPhotoProblem = 'type' | 'size'

// Тип по file.type браузера — это только подсказка пользователю; настоящую
// проверку по байтам делает backend (415).
export function requestPhotoProblem(file: { type: string, size: number }): RequestPhotoProblem | null {
  if (!REQUEST_PHOTO_TYPES.includes(file.type)) return 'type'
  if (file.size > MAX_REQUEST_PHOTO_BYTES) return 'size'
  return null
}

// Сколько файлов из выбранных реально загрузить, не превышая лимит.
export function photosToUpload<T>(selected: readonly T[], alreadyHave: number): T[] {
  const room = Math.max(0, MAX_REQUEST_PHOTOS - alreadyHave)
  return selected.slice(0, room)
}
