// Список адресов для sitemap.xml и текст robots.txt (server/routes).
// Чистые функции — проверяются тестами без сервера.

export interface SitemapUrl {
  loc: string
  lastmod?: string // YYYY-MM-DD
}

// Публичные страницы без данных.
export const STATIC_PATHS = ['/marketplace', '/how-it-works', '/help', '/contacts', '/terms', '/privacy']

// Закрытые и служебные разделы — поисковикам там делать нечего.
// «$» — точное совпадение: /marketplace/contractor (свой профиль мастера)
// закрыт, а /marketplace/contractors/{id} (публичные профили) — нет.
export const DISALLOW = [
  '/admin',
  '/auth/',
  '/projects',
  '/orders',
  '/my-requests',
  '/notifications',
  '/reviews',
  '/marketplace/contractor$',
  '/marketplace/offers',
]

function xmlEscape(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
}

export function sitemapXml(urls: SitemapUrl[]): string {
  const body = urls.map(u => `  <url><loc>${xmlEscape(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`).join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`
}

export function robotsTxt(siteUrl: string): string {
  return [
    'User-agent: *',
    ...DISALLOW.map(p => `Disallow: ${p}`),
    '',
    `Sitemap: ${siteUrl.replace(/\/+$/, '')}/sitemap.xml`,
    '',
  ].join('\n')
}

// «2026-11-29T10:00:00Z» → «2026-11-29»; что-то другое — без lastmod.
export function dateOnly(iso: string | undefined): string | undefined {
  return iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10) : undefined
}
