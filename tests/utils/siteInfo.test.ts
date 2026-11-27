import { describe, expect, it } from 'vitest'
import { HELP, HOW_IT_WORKS } from '~/content/info'
import { LEGAL_UPDATED, PRIVACY, TERMS } from '~/content/legal'
import type { InfoDoc } from '~/content/types'
import { fillSiteInfo, fillText } from '~/utils/siteInfo'

const KNOWN_TOKENS = new Set(['operator', 'details', 'email', 'site'])

function allTexts(doc: InfoDoc): string[] {
  return [doc.title, doc.intro ?? '', ...doc.sections.flatMap(s => [s.heading, ...(s.paragraphs ?? []), ...(s.items ?? [])])]
}

describe('fillText', () => {
  it('replaces known tokens and leaves unknown ones visible', () => {
    expect(fillText('Пишите на {email} ({site}) — {oops}', { email: 'a@b.uz', site: 'x.uz' })).toBe('Пишите на a@b.uz (x.uz) — {oops}')
  })
})

describe('fillSiteInfo', () => {
  it('fills every part of a document without changing its shape', () => {
    const filled = fillSiteInfo(TERMS.ru, { operator: 'ИП Тест', details: 'ИНН 1', email: 'e@x.uz', site: 'x.uz' })
    expect(filled.sections).toHaveLength(TERMS.ru.sections.length)
    expect(allTexts(filled).join(' ')).not.toMatch(/\{(operator|details|email|site)\}/)
    expect(filled.intro).toContain('ИП Тест')
  })
})

describe('content', () => {
  const docs = { TERMS, PRIVACY, HOW_IT_WORKS, HELP }

  it.each(Object.entries(docs))('%s: ru and uz have the same sections, lists and paragraphs', (_name, doc) => {
    expect(doc.uz.sections.length).toBe(doc.ru.sections.length)
    doc.ru.sections.forEach((s, i) => {
      const uz = doc.uz.sections[i]!
      expect(uz.items?.length ?? 0).toBe(s.items?.length ?? 0)
      expect(uz.paragraphs?.length ?? 0).toBe(s.paragraphs?.length ?? 0)
    })
  })

  it.each(Object.entries(docs))('%s: uses only known tokens', (_name, doc) => {
    for (const lang of ['ru', 'uz'] as const) {
      for (const text of allTexts(doc[lang])) {
        for (const [, token] of text.matchAll(/\{(\w+)\}/g)) expect(KNOWN_TOKENS.has(token!), `${lang}: {${token}}`).toBe(true)
      }
    }
  })

  it('legal documents name the operator and the contact email', () => {
    for (const doc of [TERMS, PRIVACY]) {
      for (const lang of ['ru', 'uz'] as const) {
        const text = allTexts(doc[lang]).join(' ')
        expect(text).toContain('{operator}')
        expect(text).toContain('{email}')
      }
    }
  })

  it('the legal revision date is a valid ISO date', () => {
    expect(LEGAL_UPDATED).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(Number.isNaN(Date.parse(LEGAL_UPDATED))).toBe(false)
  })
})

describe('formatLongDate', () => {
  it('writes Uzbek months by hand (Chromium has no Uzbek month names)', async () => {
    const { formatLongDate } = await import('~/utils/i18nFormat')
    expect(formatLongDate(new Date(2026, 10, 24), 'uz')).toBe('2026-yil 24-noyabr')
    expect(formatLongDate(new Date(2026, 0, 5), 'ru')).toMatch(/5 января 2026/)
  })
})
