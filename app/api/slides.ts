// Публичный слайдер главной: GET /api/v1/slides (см. remon-back
// slide_handler.go List) — включённые слайды, у которых сейчас идёт
// период показа, уже в порядке показа. Без авторизации.
//
// Тексты — на обоих языках сайта (любой может быть null), audiences — кому
// показывать. Язык и аудиторию выбирает фронт (utils/promoSlides.ts):
// ответ один для всех, ?audience= не используем.
import { apiFetch } from './client'

// guest — не вошёл, client — вошёл и не мастер, contractor — мастер.
export type SlideAudience = 'guest' | 'client' | 'contractor'
export const SLIDE_AUDIENCES: readonly SlideAudience[] = ['guest', 'client', 'contractor']

export interface PublicSlideDto {
  id: string
  image_url: string
  mobile_image_url: string | null
  title_ru: string | null
  title_uz: string | null
  subtitle_ru: string | null
  subtitle_uz: string | null
  link_url: string | null
  audiences: SlideAudience[]
}

export interface PublicSlide {
  id: string
  imageUrl: string
  // Для узких экранов вместо imageUrl (если задана).
  mobileImageUrl: string | null
  titleRu: string | null
  titleUz: string | null
  subtitleRu: string | null
  subtitleUz: string | null
  // Путь сайта "/..." или абсолютный http(s) URL, либо null — не кликается.
  linkUrl: string | null
  audiences: SlideAudience[]
}

export async function getPublicSlides(options: { signal?: AbortSignal } = {}): Promise<PublicSlide[]> {
  const items = await apiFetch<PublicSlideDto[]>('/api/v1/slides', { auth: false, signal: options.signal })
  return items.map(dto => ({
    id: dto.id,
    imageUrl: dto.image_url,
    mobileImageUrl: dto.mobile_image_url,
    titleRu: dto.title_ru,
    titleUz: dto.title_uz,
    subtitleRu: dto.subtitle_ru,
    subtitleUz: dto.subtitle_uz,
    linkUrl: dto.link_url,
    audiences: dto.audiences ?? [...SLIDE_AUDIENCES],
  }))
}
