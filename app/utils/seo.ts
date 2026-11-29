// Тексты SEO для страниц с данными (заголовок, описание, картинка превью).
// Чистые функции: t — функция перевода, locale — 'ru' | 'uz'.
import type { PublicContractorProfile } from '~/api/types'
import { locationDisplayName } from '~/utils/location'

type T = (key: string, params?: Record<string, unknown>) => string

export interface SeoTexts {
  title: string
  description: string
  image: string | null
}

// Первые max услуг через запятую, с заглавной только у первой.
function servicesList(names: string[], max = 3): string {
  const list = names.map(n => n.trim()).filter(Boolean)
  const shown = list.slice(0, max).map((n, i) => (i === 0 ? n : n.charAt(0).toLowerCase() + n.slice(1)))
  return shown.join(', ')
}

export function contractorSeo(c: PublicContractorProfile, t: T, locale: string): SeoTexts {
  const name = c.name.trim() || t('contractors.fallbackName')
  const services = servicesList(c.services.map(s => s.workType)) || t('seo.contractorFallbackService')
  const city = c.location?.city?.trim() ? locationDisplayName(c.location.city.trim(), locale) : ''
  const title = city ? `${name} — ${services}, ${city}` : `${name} — ${services}`

  const rating = c.rating != null && c.reviewsCount > 0
    ? t('seo.contractorRating', { rating: c.rating.toFixed(1), count: c.reviewsCount })
    : ''
  const about = c.description.trim()
  const description = t('seo.contractorDescription', {
    name,
    services,
    city: city ? `, ${city}` : '',
    rating,
  }) + (about ? ` ${about}` : '')

  const image = c.profilePhotoUrl || c.portfolio?.[0]?.imageUrl || null
  return { title, description, image }
}
