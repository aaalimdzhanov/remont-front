// /robots.txt — закрытые разделы и адрес карты сайта (абсолютный, от
// NUXT_PUBLIC_SITE_URL). Раньше был статичный public/robots.txt без правил.
import { robotsTxt } from '../utils/seoUrls'

export default defineEventHandler((event) => {
  const config = useRuntimeConfig(event)
  setHeader(event, 'Content-Type', 'text/plain; charset=utf-8')
  return robotsTxt(String(config.public.siteUrl))
})
