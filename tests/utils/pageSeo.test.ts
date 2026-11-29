import { describe, expect, it } from 'vitest'
import { absoluteUrl, seoDescription } from '~/composables/usePageSeo'

describe('absoluteUrl', () => {
  it('joins the site URL and a path', () => {
    expect(absoluteUrl('https://usta.uz', '/help')).toBe('https://usta.uz/help')
    expect(absoluteUrl('https://usta.uz/', 'og.jpg')).toBe('https://usta.uz/og.jpg')
  })

  it('keeps an absolute URL (contractor photo from the API)', () => {
    expect(absoluteUrl('https://usta.uz', 'https://api.usta.uz/uploads/a.jpg')).toBe('https://api.usta.uz/uploads/a.jpg')
  })
})

describe('seoDescription', () => {
  it('flattens whitespace and keeps short text as is', () => {
    expect(seoDescription('  Плитка\n\n и   ламинат ')).toBe('Плитка и ламинат')
  })

  it('cuts long text at a word boundary with an ellipsis', () => {
    const out = seoDescription('слово '.repeat(60), 50)
    expect(out.length).toBeLessThanOrEqual(50)
    expect(out.endsWith('слово…')).toBe(true)
  })
})
