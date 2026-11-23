import { describe, expect, it } from 'vitest'
import {
  MAX_REQUEST_PHOTO_BYTES,
  materialsLabel,
  missingForPublish,
  photosToUpload,
  requestObjectSummary,
  requestPhotoProblem,
  startPreferenceLabel,
} from '~/utils/requestDetails'

const t = (key: string) => key

describe('requestObjectSummary', () => {
  it('joins the building type and the room name', () => {
    expect(requestObjectSummary('house', 'Гостиная', t)).toBe('requestDetails.objectType.house · Гостиная')
  })

  it('shows only the building type for a whole-project work', () => {
    expect(requestObjectSummary('apartment', null, t)).toBe('requestDetails.objectType.apartment')
  })

  it('shows only the room when the building type is unknown — never an invented label', () => {
    expect(requestObjectSummary('castle', 'Кухня', t)).toBe('Кухня')
  })

  it('returns null when there is nothing to show', () => {
    expect(requestObjectSummary(null, '  ', t)).toBeNull()
  })
})

describe('labels', () => {
  it('map enum values to their i18n keys', () => {
    expect(startPreferenceLabel('within_month', t)).toBe('requestDetails.start.within_month')
    expect(materialsLabel('discuss', t)).toBe('requestDetails.materials.discuss')
  })
})

describe('missingForPublish', () => {
  it('lists every missing field in page order', () => {
    expect(missingForPublish({ city: ' ', startPreference: null, materials: null })).toEqual(['city', 'startPreference', 'materials'])
  })

  it('is empty when the request can be published (description and photos are optional)', () => {
    expect(missingForPublish({ city: 'Ташкент', startPreference: 'asap', materials: 'client' })).toEqual([])
  })
})

describe('requestPhotoProblem', () => {
  it('accepts JPEG/PNG/WebP up to 10 MB', () => {
    expect(requestPhotoProblem({ type: 'image/webp', size: MAX_REQUEST_PHOTO_BYTES })).toBeNull()
  })

  it('rejects other types and oversized files', () => {
    expect(requestPhotoProblem({ type: 'image/gif', size: 10 })).toBe('type')
    expect(requestPhotoProblem({ type: 'image/png', size: MAX_REQUEST_PHOTO_BYTES + 1 })).toBe('size')
  })
})

describe('photosToUpload', () => {
  it('takes only as many files as still fit in the 5-photo limit', () => {
    expect(photosToUpload(['a', 'b', 'c'], 3)).toEqual(['a', 'b'])
    expect(photosToUpload(['a'], 5)).toEqual([])
    expect(photosToUpload(['a', 'b'], 0)).toEqual(['a', 'b'])
  })
})
