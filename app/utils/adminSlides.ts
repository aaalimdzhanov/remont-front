// Чистая логика слайдов в админке: проверка полей и файла (зеркало
// remon-back domain/slide — окончательное решение за backend), статус
// показа, перевод между <input type="datetime-local"> и RFC 3339,
// перестановка порядка.
import type { AdminSlide } from '~/api/adminTypes'
import { SLIDE_AUDIENCES, type SlideAudience } from '~/api/slides'

export const SLIDE_TITLE_MAX = 200
export const SLIDE_SUBTITLE_MAX = 500
export const SLIDE_LINK_MAX = 2000
export const SLIDE_IMAGE_MAX_BYTES = 10 * 1024 * 1024
export const SLIDE_IMAGE_TYPES: readonly string[] = ['image/jpeg', 'image/png', 'image/webp']

// i18n-ключ ошибки файла или null.
export function slideImageError(file: { type: string, size: number }): string | null {
  if (!SLIDE_IMAGE_TYPES.includes(file.type)) return 'admin.slides.errors.imageType'
  if (file.size > SLIDE_IMAGE_MAX_BYTES) return 'admin.slides.errors.imageSize'
  return null
}

// Путь сайта "/..." (не "//host") или абсолютный http(s) URL — как
// validLink на backend (никаких javascript:, data: и т.п.).
export function isValidSlideLink(link: string): boolean {
  if (!link || link.length > SLIDE_LINK_MAX || /\s/.test(link)) return false
  if (link.startsWith('/')) return !link.startsWith('//') && !link.startsWith('/\\')
  try {
    const u = new URL(link)
    return (u.protocol === 'http:' || u.protocol === 'https:') && u.host !== ''
  } catch {
    return false
  }
}

function charCount(value: string): number {
  return Array.from(value).length
}

export interface SlideForm {
  titleRu: string
  titleUz: string
  subtitleRu: string
  subtitleUz: string
  linkUrl: string
  audiences: readonly SlideAudience[]
  sortOrder: string
  startsAt: string // datetime-local
  endsAt: string // datetime-local
}

export function validateSlideForm(f: SlideForm): Record<string, string> {
  const e: Record<string, string> = {}
  if (charCount(f.titleRu.trim()) > SLIDE_TITLE_MAX) e.titleRu = 'admin.slides.errors.titleLength'
  if (charCount(f.titleUz.trim()) > SLIDE_TITLE_MAX) e.titleUz = 'admin.slides.errors.titleLength'
  if (charCount(f.subtitleRu.trim()) > SLIDE_SUBTITLE_MAX) e.subtitleRu = 'admin.slides.errors.subtitleLength'
  if (charCount(f.subtitleUz.trim()) > SLIDE_SUBTITLE_MAX) e.subtitleUz = 'admin.slides.errors.subtitleLength'
  if (f.audiences.length === 0) e.audiences = 'admin.slides.errors.audiences'
  if (f.linkUrl.trim() && !isValidSlideLink(f.linkUrl.trim())) e.linkUrl = 'admin.slides.errors.link'
  if (!/^\d+$/.test(f.sortOrder.trim())) e.sortOrder = 'admin.validation.sortOrder'
  const start = localInputToIso(f.startsAt)
  const end = localInputToIso(f.endsAt)
  if (start && end && new Date(end) <= new Date(start)) e.endsAt = 'admin.slides.errors.period'
  return e
}

// "2026-12-01T09:30" (местное время браузера) → "2026-12-01T04:30:00.000Z".
export function localInputToIso(value: string): string | null {
  if (!value) return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

// RFC 3339 → значение для datetime-local в местном времени браузера.
export function isoToLocalInput(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export type SlideStatus = 'visible' | 'inactive' | 'scheduled' | 'ended'

// Почему слайд показывается или нет. visibleNow считает backend; для
// невидимого уточняем причину: выключен, ещё не начался или уже закончился.
export function slideStatus(s: Pick<AdminSlide, 'visibleNow' | 'isActive' | 'startsAt' | 'endsAt'>, now: Date = new Date()): SlideStatus {
  if (s.visibleNow) return 'visible'
  if (!s.isActive) return 'inactive'
  if (s.startsAt && new Date(s.startsAt) > now) return 'scheduled'
  if (s.endsAt && new Date(s.endsAt) <= now) return 'ended'
  return 'inactive'
}

// Слайды в порядке показа (как ListAll на backend: sort_order, затем
// created_at — тут updatedAt недоступен для created_at, порядок от backend
// сохраняется стабильной сортировкой).
export function sortSlides<T extends { sortOrder: number }>(slides: T[]): T[] {
  return [...slides].sort((a, b) => a.sortOrder - b.sortOrder)
}

// Перемещение слайда на одну позицию: новый порядок 0..n-1 для всего
// списка и только те слайды, у которых sort_order реально изменился —
// их и нужно сохранить.
export function moveSlide<T extends { id: string, sortOrder: number }>(slides: T[], id: string, delta: -1 | 1): { id: string, sortOrder: number }[] {
  const ordered = sortSlides(slides)
  const i = ordered.findIndex(s => s.id === id)
  const j = i + delta
  if (i === -1 || j < 0 || j >= ordered.length) return []
  const next = [...ordered]
  ;[next[i], next[j]] = [next[j]!, next[i]!]
  return next
    .map((s, index) => ({ id: s.id, sortOrder: index, changed: s.sortOrder !== index }))
    .filter(x => x.changed)
    .map(({ id, sortOrder }) => ({ id, sortOrder }))
}

export function slideFieldsOf(s: AdminSlide) {
  return {
    titleRu: s.titleRu,
    titleUz: s.titleUz,
    subtitleRu: s.subtitleRu,
    subtitleUz: s.subtitleUz,
    linkUrl: s.linkUrl,
    audiences: [...s.audiences],
    sortOrder: s.sortOrder,
    isActive: s.isActive,
    startsAt: s.startsAt,
    endsAt: s.endsAt,
  }
}

// Отмеченные аудитории в порядке guest, client, contractor (как хранит
// backend) — чтобы список в форме не зависел от порядка кликов.
export function toggleSlideAudience(list: readonly SlideAudience[], audience: SlideAudience): SlideAudience[] {
  const next = list.includes(audience) ? list.filter(a => a !== audience) : [...list, audience]
  return SLIDE_AUDIENCES.filter(a => next.includes(a))
}

export function isAllAudiences(list: readonly SlideAudience[]): boolean {
  return SLIDE_AUDIENCES.every(a => list.includes(a))
}

// Заголовок для карточки в админке: русский, иначе узбекский.
export function adminSlideTitle(s: Pick<AdminSlide, 'titleRu' | 'titleUz'>): string | null {
  return s.titleRu?.trim() || s.titleUz?.trim() || null
}

export function adminSlideSubtitle(s: Pick<AdminSlide, 'subtitleRu' | 'subtitleUz'>): string | null {
  return s.subtitleRu?.trim() || s.subtitleUz?.trim() || null
}
