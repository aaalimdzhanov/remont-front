// /sitemap.xml — карта сайта для поисковиков: публичные страницы, профили
// мастеров и открытые заявки (из API). Кэш 10 минут — бэкенд не
// опрашивается на каждый заход робота. Если API недоступен, отдаём хотя
// бы статичные страницы.
import { dateOnly, sitemapXml, STATIC_PATHS, type SitemapUrl } from '../utils/seoUrls'

const MAX_REQUESTS = 5000
const PAGE = 100

export default defineCachedEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  const site = String(config.public.siteUrl).replace(/\/+$/, '')
  const api = String(config.apiBaseUrlServer || config.public.apiBaseUrl).replace(/\/+$/, '')

  const urls: SitemapUrl[] = STATIC_PATHS.map(p => ({ loc: site + p }))

  try {
    const contractors = await $fetch<{ id: string }[]>(`${api}/api/v1/contractors`)
    for (const c of contractors) urls.push({ loc: `${site}/marketplace/contractors/${c.id}` })
  } catch (err) {
    console.warn('[sitemap] contractors unavailable', String(err))
  }

  try {
    for (let offset = 0; offset < MAX_REQUESTS; offset += PAGE) {
      const page = await $fetch<{ items: { id: string, created_at: string }[], total: number }>(
        `${api}/api/v1/marketplace/requests/open`, { query: { limit: PAGE, offset } })
      for (const r of page.items) urls.push({ loc: `${site}/marketplace/requests/${r.id}`, lastmod: dateOnly(r.created_at) })
      if (page.items.length < PAGE || offset + PAGE >= page.total) break
    }
  } catch (err) {
    console.warn('[sitemap] requests unavailable', String(err))
  }

  setHeader(event, 'Content-Type', 'application/xml; charset=utf-8')
  return sitemapXml(urls)
}, { maxAge: 600, name: 'sitemap', getKey: () => 'sitemap' })
