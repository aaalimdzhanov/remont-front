import { describe, expect, it } from 'vitest'
import { dateOnly, robotsTxt, sitemapXml } from '../../server/utils/seoUrls'

describe('sitemapXml', () => {
  it('lists urls with optional lastmod and escapes XML', () => {
    const xml = sitemapXml([
      { loc: 'https://usta.uz/marketplace' },
      { loc: 'https://usta.uz/marketplace/requests/1?a=1&b=2', lastmod: '2026-11-29' },
    ])
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">')
    expect(xml).toContain('<url><loc>https://usta.uz/marketplace</loc></url>')
    expect(xml).toContain('<loc>https://usta.uz/marketplace/requests/1?a=1&amp;b=2</loc><lastmod>2026-11-29</lastmod>')
  })
})

describe('robotsTxt', () => {
  it('closes private sections, keeps public master profiles, points to the sitemap', () => {
    const txt = robotsTxt('https://usta.uz/')
    expect(txt).toContain('Disallow: /admin')
    expect(txt).toContain('Disallow: /marketplace/contractor$')
    expect(txt).not.toMatch(/Disallow: \/marketplace\/contractors/)
    expect(txt).not.toMatch(/Disallow: \/marketplace\n/)
    expect(txt).toContain('Sitemap: https://usta.uz/sitemap.xml')
  })
})

describe('dateOnly', () => {
  it('cuts an ISO timestamp to the date', () => {
    expect(dateOnly('2026-11-29T10:00:00Z')).toBe('2026-11-29')
    expect(dateOnly('bad')).toBeUndefined()
    expect(dateOnly(undefined)).toBeUndefined()
  })
})
