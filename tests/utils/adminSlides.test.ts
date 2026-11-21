import { describe, expect, it } from 'vitest'
import {
  isoToLocalInput,
  isValidSlideLink,
  localInputToIso,
  moveSlide,
  slideImageError,
  slideStatus,
  toggleSlideAudience,
  validateSlideForm,
} from '~/utils/adminSlides'

describe('slide rules (зеркало remon-back domain/slide)', () => {
  it('links: site path or http(s) URL only', () => {
    expect(isValidSlideLink('/marketplace')).toBe(true)
    expect(isValidSlideLink('https://example.com/promo')).toBe(true)
    expect(isValidSlideLink('//evil.com')).toBe(false)
    expect(isValidSlideLink('/\\evil.com')).toBe(false)
    expect(isValidSlideLink('javascript:alert(1)')).toBe(false)
    expect(isValidSlideLink('/with space')).toBe(false)
    expect(isValidSlideLink('marketplace')).toBe(false)
  })

  it('image: JPEG/PNG/WebP up to 10 MB', () => {
    expect(slideImageError({ type: 'image/webp', size: 1000 })).toBeNull()
    expect(slideImageError({ type: 'image/gif', size: 1000 })).toBe('admin.slides.errors.imageType')
    expect(slideImageError({ type: 'image/png', size: 10 * 1024 * 1024 + 1 })).toBe('admin.slides.errors.imageSize')
  })

  it('form: lengths, link, order, period', () => {
    const ok = { titleRu: 'Ремонт', titleUz: '', subtitleRu: '', subtitleUz: '', linkUrl: '', audiences: ['guest'] as const, sortOrder: '0', startsAt: '', endsAt: '' }
    expect(validateSlideForm(ok)).toEqual({})
    expect(validateSlideForm({ ...ok, titleRu: 'я'.repeat(201) }).titleRu).toBe('admin.slides.errors.titleLength')
    expect(validateSlideForm({ ...ok, titleUz: 'o‘'.repeat(101) }).titleUz).toBe('admin.slides.errors.titleLength')
    expect(validateSlideForm({ ...ok, subtitleUz: 'x'.repeat(501) }).subtitleUz).toBe('admin.slides.errors.subtitleLength')
    expect(validateSlideForm({ ...ok, audiences: [] }).audiences).toBe('admin.slides.errors.audiences')
    expect(validateSlideForm({ ...ok, linkUrl: 'ftp://x' }).linkUrl).toBe('admin.slides.errors.link')
    expect(validateSlideForm({ ...ok, sortOrder: '-1' }).sortOrder).toBe('admin.validation.sortOrder')
    expect(validateSlideForm({ ...ok, startsAt: '2026-12-02T00:00', endsAt: '2026-12-01T00:00' }).endsAt).toBe('admin.slides.errors.period')
    expect(validateSlideForm({ ...ok, startsAt: '2026-12-01T00:00', endsAt: '2026-12-01T00:00' }).endsAt).toBe('admin.slides.errors.period')
  })

  it('datetime-local ↔ RFC 3339 round trip, empty = null', () => {
    expect(localInputToIso('')).toBeNull()
    const iso = localInputToIso('2026-12-01T09:30')!
    expect(iso).toMatch(/Z$/)
    expect(isoToLocalInput(iso)).toBe('2026-12-01T09:30')
    expect(isoToLocalInput(null)).toBe('')
  })

  it('status explains why a slide is hidden', () => {
    const now = new Date('2026-11-19T12:00:00Z')
    const base = { visibleNow: false, isActive: true, startsAt: null, endsAt: null }
    expect(slideStatus({ ...base, visibleNow: true }, now)).toBe('visible')
    expect(slideStatus({ ...base, isActive: false }, now)).toBe('inactive')
    expect(slideStatus({ ...base, startsAt: '2026-12-01T00:00:00Z' }, now)).toBe('scheduled')
    expect(slideStatus({ ...base, endsAt: '2026-11-01T00:00:00Z' }, now)).toBe('ended')
  })

  it('moveSlide renumbers 0..n-1 and returns only changed slides', () => {
    const slides = [{ id: 'a', sortOrder: 0 }, { id: 'b', sortOrder: 5 }, { id: 'c', sortOrder: 7 }]
    expect(moveSlide(slides, 'c', -1)).toEqual([{ id: 'c', sortOrder: 1 }, { id: 'b', sortOrder: 2 }])
    expect(moveSlide(slides, 'a', -1)).toEqual([])
    expect(moveSlide([{ id: 'a', sortOrder: 0 }, { id: 'b', sortOrder: 1 }], 'a', 1)).toEqual([{ id: 'b', sortOrder: 0 }, { id: 'a', sortOrder: 1 }])
  })
})

describe('toggleSlideAudience', () => {
  it('toggles and keeps the backend order guest, client, contractor', () => {
    expect(toggleSlideAudience(['contractor'], 'guest')).toEqual(['guest', 'contractor'])
    expect(toggleSlideAudience(['guest', 'client', 'contractor'], 'client')).toEqual(['guest', 'contractor'])
    expect(toggleSlideAudience(['guest'], 'guest')).toEqual([])
  })
})
