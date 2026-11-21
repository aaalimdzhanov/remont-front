// Баннер первого экрана главной (см. remon-back hero_banner_handler.go).
// Публичный GET без авторизации: оба языка сразу или null, если баннер
// выключен. Админка: полная замена текстов (PUT JSON) и фото отдельно
// (multipart file, как у слайдов; DELETE — вернуть встроенное фото).
import { apiFetch } from './client'
import type {
  AdminHeroBanner,
  AdminHeroBannerDto,
  HeroBanner,
  HeroBannerContentInput,
  HeroBannerDto,
} from './adminTypes'

export function toHeroBanner(dto: HeroBannerDto): HeroBanner {
  return {
    title: dto.title,
    subtitle: dto.subtitle,
    points: dto.points.map(p => ({ icon: p.icon, text: p.text })),
    cta: dto.cta,
    imageUrl: dto.image_url,
    mobileImageUrl: dto.mobile_image_url,
  }
}

function toAdminHeroBanner(dto: AdminHeroBannerDto): AdminHeroBanner {
  return { ...toHeroBanner(dto), isActive: dto.is_active, updatedAt: dto.updated_at }
}

export async function getHeroBanner(): Promise<HeroBanner | null> {
  const dto = await apiFetch<HeroBannerDto | null>('/api/v1/hero-banner', { auth: false })
  return dto ? toHeroBanner(dto) : null
}

const ADMIN = '/api/v1/admin/hero-banner'

export async function getAdminHeroBanner(): Promise<AdminHeroBanner> {
  return toAdminHeroBanner(await apiFetch<AdminHeroBannerDto>(ADMIN))
}

export async function updateAdminHeroBanner(input: HeroBannerContentInput): Promise<AdminHeroBanner> {
  return toAdminHeroBanner(await apiFetch<AdminHeroBannerDto>(ADMIN, {
    method: 'PUT',
    body: {
      title: input.title,
      subtitle: input.subtitle,
      points: input.points,
      cta: input.cta,
      is_active: input.isActive,
    },
  }))
}

function fileForm(file: File): FormData {
  const form = new FormData()
  form.append('file', file)
  return form
}

export async function setAdminHeroBannerImage(kind: 'image' | 'mobile-image', file: File): Promise<AdminHeroBanner> {
  return toAdminHeroBanner(await apiFetch<AdminHeroBannerDto>(`${ADMIN}/${kind}`, { method: 'PUT', body: fileForm(file) }))
}

export async function deleteAdminHeroBannerImage(kind: 'image' | 'mobile-image'): Promise<AdminHeroBanner> {
  return toAdminHeroBanner(await apiFetch<AdminHeroBannerDto>(`${ADMIN}/${kind}`, { method: 'DELETE' }))
}
