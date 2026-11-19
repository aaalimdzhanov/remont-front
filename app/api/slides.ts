// Публичный слайдер главной: GET /api/v1/slides (см. remon-back
// slide_handler.go List) — включённые слайды, у которых сейчас идёт
// период показа, уже в порядке показа. Без авторизации.
import { apiFetch } from './client'

export interface PublicSlideDto {
  id: string
  image_url: string
  mobile_image_url: string | null
  title: string | null
  subtitle: string | null
  link_url: string | null
}

export interface PublicSlide {
  id: string
  imageUrl: string
  // Для узких экранов вместо imageUrl (если задана).
  mobileImageUrl: string | null
  title: string | null
  subtitle: string | null
  // Путь сайта "/..." или абсолютный http(s) URL, либо null — не кликается.
  linkUrl: string | null
}

export async function getPublicSlides(options: { signal?: AbortSignal } = {}): Promise<PublicSlide[]> {
  const items = await apiFetch<PublicSlideDto[]>('/api/v1/slides', { auth: false, signal: options.signal })
  return items.map(dto => ({
    id: dto.id,
    imageUrl: dto.image_url,
    mobileImageUrl: dto.mobile_image_url,
    title: dto.title,
    subtitle: dto.subtitle,
    linkUrl: dto.link_url,
  }))
}
