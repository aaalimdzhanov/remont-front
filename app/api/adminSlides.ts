// Слайдер главной в админке (/api/v1/admin/slides, см. remon-back
// internal/delivery/handler/slide_handler.go). Создание и картинки —
// multipart/form-data с полем file (JPEG/PNG/WebP, ≤ 10 МБ); Content-Type с
// boundary ставит браузер. Поля правятся отдельно, JSON, полной заменой
// (audiences в PUT обязателен — отправляем текущий список).
import { apiFetch } from './client'
import { SLIDE_AUDIENCES } from './slides'
import type { AdminSlide, AdminSlideDto, AdminSlideFields } from './adminTypes'

const BASE = '/api/v1/admin/slides'

export function toAdminSlide(dto: AdminSlideDto): AdminSlide {
  return {
    id: dto.id,
    imageUrl: dto.image_url,
    mobileImageUrl: dto.mobile_image_url,
    titleRu: dto.title_ru,
    titleUz: dto.title_uz,
    subtitleRu: dto.subtitle_ru,
    subtitleUz: dto.subtitle_uz,
    linkUrl: dto.link_url,
    audiences: dto.audiences ?? [...SLIDE_AUDIENCES],
    sortOrder: dto.sort_order,
    isActive: dto.is_active,
    startsAt: dto.starts_at,
    endsAt: dto.ends_at,
    visibleNow: dto.visible_now,
    updatedAt: dto.updated_at,
  }
}

function fileForm(file: File): FormData {
  const form = new FormData()
  form.append('file', file)
  return form
}

export async function listAdminSlides(): Promise<AdminSlide[]> {
  return (await apiFetch<AdminSlideDto[]>(BASE)).map(toAdminSlide)
}

// Пустые/отсутствующие поля не отправляем: для backend это "не задано".
export async function createAdminSlide(file: File, fields: AdminSlideFields): Promise<AdminSlide> {
  const form = fileForm(file)
  if (fields.titleRu) form.append('title_ru', fields.titleRu)
  if (fields.titleUz) form.append('title_uz', fields.titleUz)
  if (fields.subtitleRu) form.append('subtitle_ru', fields.subtitleRu)
  if (fields.subtitleUz) form.append('subtitle_uz', fields.subtitleUz)
  if (fields.linkUrl) form.append('link_url', fields.linkUrl)
  // Повторяющееся поле, по значению на часть (через запятую backend не принимает).
  for (const audience of fields.audiences) form.append('audiences', audience)
  form.append('sort_order', String(fields.sortOrder))
  form.append('is_active', String(fields.isActive))
  if (fields.startsAt) form.append('starts_at', fields.startsAt)
  if (fields.endsAt) form.append('ends_at', fields.endsAt)
  return toAdminSlide(await apiFetch<AdminSlideDto>(BASE, { method: 'POST', body: form }))
}

export async function updateAdminSlide(id: string, fields: AdminSlideFields): Promise<AdminSlide> {
  return toAdminSlide(await apiFetch<AdminSlideDto>(`${BASE}/${id}`, {
    method: 'PUT',
    body: {
      title_ru: fields.titleRu,
      title_uz: fields.titleUz,
      subtitle_ru: fields.subtitleRu,
      subtitle_uz: fields.subtitleUz,
      link_url: fields.linkUrl,
      audiences: fields.audiences,
      sort_order: fields.sortOrder,
      is_active: fields.isActive,
      starts_at: fields.startsAt,
      ends_at: fields.endsAt,
    },
  }))
}

export async function setAdminSlideImage(id: string, file: File): Promise<AdminSlide> {
  return toAdminSlide(await apiFetch<AdminSlideDto>(`${BASE}/${id}/image`, { method: 'PUT', body: fileForm(file) }))
}

export async function setAdminSlideMobileImage(id: string, file: File): Promise<AdminSlide> {
  return toAdminSlide(await apiFetch<AdminSlideDto>(`${BASE}/${id}/mobile-image`, { method: 'PUT', body: fileForm(file) }))
}

export async function deleteAdminSlideMobileImage(id: string): Promise<AdminSlide> {
  return toAdminSlide(await apiFetch<AdminSlideDto>(`${BASE}/${id}/mobile-image`, { method: 'DELETE' }))
}

export async function deleteAdminSlide(id: string): Promise<void> {
  await apiFetch<void>(`${BASE}/${id}`, { method: 'DELETE' })
}
