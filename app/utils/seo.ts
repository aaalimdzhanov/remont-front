// Тексты SEO для страниц с данными (заголовок, описание, картинка превью).
// Чистые функции: t — функция перевода, locale — 'ru' | 'uz'.
import type { PublicContractorProfile, PublicMarketplaceRequest } from '~/api/types'
import { locationDisplayName } from '~/utils/location'
import { localeTag } from '~/utils/i18nFormat'
import { unitLabel } from '~/utils/work'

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

// «Город, район» на языке страницы; пусто, если город не указан.
function placeLabel(location: { city: string, district: string } | null, locale: string): string {
  const city = location?.city?.trim()
  if (!city) return ''
  const district = location?.district?.trim()
  return [city, district].filter(Boolean).map(n => locationDisplayName(n as string, locale)).join(', ')
}

export function requestSeo(r: PublicMarketplaceRequest, t: T, locale: string): SeoTexts {
  const amount = new Intl.NumberFormat(localeTag(locale), { maximumFractionDigits: 2 }).format(r.quantity)
  const work = `${r.workType.trim()}, ${amount} ${unitLabel(r.unit, t)}`
  const place = placeLabel(r.location, locale)
  const title = place ? `${work} — ${place}` : work

  const description = t('seo.requestDescription', { work, place: place ? `, ${place}` : '' })
    + (r.description.trim() ? ` ${r.description.trim()}` : '')
  return { title, description, image: r.photos[0] ?? null }
}
