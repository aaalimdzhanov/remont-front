// SEO-теги публичной страницы: title, description, превью ссылки
// (Open Graph — Telegram, WhatsApp, Facebook; Twitter card) и canonical.
// Значения — getter'ы: страница с данными (профиль мастера, заявка)
// передаёт их, когда данные загружены, и теги обновляются.
//
// Абсолютные URL (canonical, og:url, og:image) строятся от
// runtimeConfig.public.siteUrl (NUXT_PUBLIC_SITE_URL) — превью Telegram
// не понимает относительные адреса.
type Getter<T> = () => T

export interface PageSeoOptions {
  title: Getter<string>
  description: Getter<string>
  // Абсолютный URL или путь от корня сайта; по умолчанию /og-default.jpg.
  image?: Getter<string | null | undefined>
  type?: 'website' | 'profile' | 'article'
  // true — не показывать страницу в поиске (например, закрытая заявка).
  noindex?: Getter<boolean>
}

export const DEFAULT_OG_IMAGE = '/og-default.jpg'

export function absoluteUrl(siteUrl: string, pathOrUrl: string): string {
  if (/^https?:\/\//.test(pathOrUrl)) return pathOrUrl
  return siteUrl.replace(/\/+$/, '') + (pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`)
}

// Описание для meta: без переносов, не длиннее max символов (Google
// показывает ~160), обрезка по слову.
export function seoDescription(text: string, max = 160): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  if (flat.length <= max) return flat
  const cut = flat.slice(0, max - 1)
  const space = cut.lastIndexOf(' ')
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:–—-]+$/, '')}…`
}

export function usePageSeo(opts: PageSeoOptions): void {
  const config = useRuntimeConfig()
  const route = useRoute()
  const { locale } = useI18n()
  const siteUrl = () => String(config.public.siteUrl || '')

  const url = () => absoluteUrl(siteUrl(), route.path)
  const image = () => absoluteUrl(siteUrl(), opts.image?.() || DEFAULT_OG_IMAGE)
  const description = () => seoDescription(opts.description())

  useSeoMeta({
    title: opts.title,
    description,
    ogTitle: opts.title,
    ogDescription: description,
    ogType: opts.type ?? 'website',
    ogUrl: url,
    ogImage: image,
    ogLocale: () => (locale.value === 'uz' ? 'uz_UZ' : 'ru_RU'),
    twitterCard: 'summary_large_image',
    twitterTitle: opts.title,
    twitterDescription: description,
    twitterImage: image,
    robots: () => (opts.noindex?.() ? 'noindex, follow' : undefined),
  })
  useHead({
    link: [{ rel: 'canonical', href: url }],
  })
}
