import { describe, expect, it } from 'vitest'
import { contractorSeo, requestSeo } from '~/utils/seo'
import type { PublicContractorProfile, PublicMarketplaceRequest } from '~/api/types'

const t = (key: string, p?: Record<string, unknown>) => {
  const texts: Record<string, string> = {
    'contractors.fallbackName': 'Мастер',
    'seo.contractorFallbackService': 'мастер по ремонту',
    'seo.contractorDescription': '{name} — {services}{city}. {rating}Цены.',
    'seo.contractorRating': 'Рейтинг {rating} из 5, отзывов: {count}. ',
    'seo.requestDescription': 'Заявка на ремонт: {work}{place}. Отклики.',
    'builder.unit.m2': 'м²',
    'builder.unit.pcs': 'шт',
  }
  return (texts[key] ?? key).replace(/\{(\w+)\}/g, (_, k) => String(p?.[k] ?? ''))
}

const base: PublicContractorProfile = {
  id: 'c1', name: 'Азиз', description: '', rating: null, reviewsCount: 0,
  location: { city: 'Ташкент', district: '' },
  services: [
    { workTypeId: 'w1', workType: 'Укладка плитки', priceFrom: null, priceTo: null },
    { workTypeId: 'w2', workType: 'Паркет', priceFrom: null, priceTo: null },
  ],
  portfolio: [], profilePhotoUrl: null,
}

describe('contractorSeo', () => {
  it('builds the title from name, services and city', () => {
    expect(contractorSeo(base, t, 'ru').title).toBe('Азиз — Укладка плитки, паркет, Ташкент')
  })

  it('shows the city in Uzbek for uz', () => {
    expect(contractorSeo(base, t, 'uz').title).toBe('Азиз — Укладка плитки, паркет, Toshkent')
  })

  it('adds the rating only when there are reviews, and the own description', () => {
    expect(contractorSeo(base, t, 'ru').description).toBe('Азиз — Укладка плитки, паркет, Ташкент. Цены.')
    const rated = { ...base, rating: 4.75, reviewsCount: 12, description: 'Опыт 10 лет.' }
    expect(contractorSeo(rated, t, 'ru').description).toBe('Азиз — Укладка плитки, паркет, Ташкент. Рейтинг 4.8 из 5, отзывов: 12. Цены. Опыт 10 лет.')
  })

  it('falls back when there are no services, no city, no name', () => {
    const bare = { ...base, name: ' ', services: [], location: null }
    expect(contractorSeo(bare, t, 'ru').title).toBe('Мастер — мастер по ремонту')
  })

  it('uses the profile photo, else the first portfolio image, else none', () => {
    expect(contractorSeo(base, t, 'ru').image).toBeNull()
    const withWork = { ...base, portfolio: [{ id: 'p', imageUrl: 'https://x/w.jpg', title: '', description: '', sortOrder: 0 }] }
    expect(contractorSeo(withWork, t, 'ru').image).toBe('https://x/w.jpg')
    expect(contractorSeo({ ...withWork, profilePhotoUrl: 'https://x/me.jpg' }, t, 'ru').image).toBe('https://x/me.jpg')
  })
})

const request: PublicMarketplaceRequest = {
  id: 'r1', workTypeId: 'w1', workType: 'Укладка плитки', quantity: 20.5, unit: 'm2', status: 'open',
  createdAt: '2026-11-01T00:00:00Z', location: { city: 'Ташкент', district: 'Чиланзарский район' },
  description: '', startPreference: null, materials: null, photos: [], offersCount: 0, objectType: null, roomName: null,
}

describe('requestSeo', () => {
  it('builds the title from work, amount and place', () => {
    expect(requestSeo(request, t, 'ru').title).toBe('Укладка плитки, 20,5 м² — Ташкент, Чиланзарский район')
  })

  it('works without a city and adds the client description', () => {
    const r = { ...request, location: null, quantity: 7, unit: 'pcs' as const, description: 'Срочно.' }
    expect(requestSeo(r, t, 'ru').title).toBe('Укладка плитки, 7 шт')
    expect(requestSeo(r, t, 'ru').description).toBe('Заявка на ремонт: Укладка плитки, 7 шт. Отклики. Срочно.')
  })

  it('uses the first photo for the preview', () => {
    expect(requestSeo(request, t, 'ru').image).toBeNull()
    expect(requestSeo({ ...request, photos: ['https://x/1.jpg', 'https://x/2.jpg'] }, t, 'ru').image).toBe('https://x/1.jpg')
  })
})
