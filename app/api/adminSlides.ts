// Слайдер главной в админке (/api/v1/admin/slides, см. remon-back
// internal/delivery/handler/slide_handler.go). Создание и картинки —
// multipart/form-data с полем file (JPEG/PNG/WebP, ≤ 10 МБ); Content-Type с
// boundary ставит браузер. Поля правятся отдельно, JSON, полной заменой.
import { apiFetch } from './client'
import type { AdminSlide, AdminSlideDto, AdminSlideFields } from './adminTypes'

const BASE = '/api/v1/admin/slides'

export function toAdminSlide(dto: AdminSlideDto): AdminSlide {
  return {
    id: dto.id,
    imageUrl: dto.image_url,
    mobileImageUrl: dto.mobile_image_url,
    title: dto.title,
    subtitle: dto.subtitle,
    linkUrl: dto.link_url,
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
  if (fields.title) form.append('title', fields.title)
  if (fields.subtitle) form.append('subtitle', fields.subtitle)
  if (fields.linkUrl) form.append('link_url', fields.linkUrl)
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
      title: fields.title,
      subtitle: fields.subtitle,
      link_url: fields.linkUrl,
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
