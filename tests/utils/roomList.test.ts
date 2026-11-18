import { describe, expect, it } from 'vitest'
import {
  isRoomListValid,
  layoutRoomList,
  nextRoomName,
  roomListArea,
  roomListNames,
  roomListTemplate,
  ROOM_LIST_MAX,
  validateRoomSide,
} from '~/utils/roomList'
import { isRectanglesIntersecting } from '~/geometry/validation'

function bounds(p: { x: number, z: number, width: number, length: number }) {
  return { x: p.x, z: p.z, width: p.width, length: p.length }
}

describe('validateRoomSide', () => {
  it('requires a finite number between 0.5 and 30 m', () => {
    expect(validateRoomSide(null)).toBe('required')
    expect(validateRoomSide(Number.NaN)).toBe('required')
    expect(validateRoomSide(0.4)).toBe('tooSmall')
    expect(validateRoomSide(0.5)).toBeNull()
    expect(validateRoomSide(30)).toBeNull()
    expect(validateRoomSide(30.1)).toBe('tooLarge')
  })
})

describe('isRoomListValid', () => {
  const ok = [{ type: 'kitchen' as const, width: 3, length: 4 }]
  it('accepts a valid list with a valid ceiling', () => {
    expect(isRoomListValid(ok, 2.7)).toBe(true)
  })
  it('rejects empty list, bad side, bad ceiling, too many rooms', () => {
    expect(isRoomListValid([], 2.7)).toBe(false)
    expect(isRoomListValid([{ type: 'kitchen', width: null, length: 4 }], 2.7)).toBe(false)
    expect(isRoomListValid(ok, 1.9)).toBe(false)
    expect(isRoomListValid(ok, null)).toBe(false)
    expect(isRoomListValid(Array.from({ length: ROOM_LIST_MAX + 1 }, () => ok[0]!), 2.7)).toBe(false)
  })
})

describe('roomListTemplate', () => {
  it('N rooms = living room + N-1 bedrooms + kitchen, bathroom, hallway', () => {
    expect(roomListTemplate(1).map(r => r.type)).toEqual(['living_room', 'kitchen', 'bathroom', 'hallway'])
    expect(roomListTemplate(2).map(r => r.type)).toEqual(['living_room', 'bedroom', 'kitchen', 'bathroom', 'hallway'])
    expect(roomListTemplate(4).filter(r => r.type === 'bedroom')).toHaveLength(3)
  })
  it('returns fresh copies (editing one does not leak into the next call)', () => {
    const a = roomListTemplate(2)
    a[0]!.width = 99
    expect(roomListTemplate(2)[0]!.width).toBe(4)
  })
  it('2-room template is a plausible ~60 m² apartment', () => {
    const area = roomListArea(roomListTemplate(2))
    expect(area).toBeGreaterThan(45)
    expect(area).toBeLessThan(70)
  })
})

describe('roomListNames', () => {
  const label = (t: string) => ({ bedroom: 'Спальня', kitchen: 'Кухня' } as Record<string, string>)[t] ?? t
  it('numbers only repeated types', () => {
    expect(roomListNames(['bedroom', 'kitchen', 'bedroom'], label)).toEqual(['Спальня 1', 'Кухня', 'Спальня 2'])
  })
})

describe('roomListArea', () => {
  it('sums valid rows, skips invalid ones, rounds to 0.1', () => {
    expect(roomListArea([
      { type: 'kitchen', width: 3.3, length: 3.3 },
      { type: 'bedroom', width: null, length: 4 },
    ])).toBe(10.9)
  })
})

describe('layoutRoomList', () => {
  it('(sanity) the overlap helper used below does detect overlaps', () => {
    expect(isRectanglesIntersecting(bounds({ x: 0, z: 0, width: 2, length: 2 }), bounds({ x: 1, z: 1, width: 2, length: 2 }))).toBe(true)
    expect(isRectanglesIntersecting(bounds({ x: 0, z: 0, width: 2, length: 2 }), bounds({ x: 2, z: 0, width: 2, length: 2 }))).toBe(false)
  })

  it('empty list → empty layout', () => {
    expect(layoutRoomList([])).toEqual({ width: 0, length: 0, placements: [] })
  })

  it('keeps placements in input order with input sizes (possibly rotated 90°)', () => {
    const rooms = [{ width: 2, length: 2 }, { width: 4, length: 5 }, { width: 3, length: 4 }]
    const layout = layoutRoomList(rooms)
    expect(layout.placements.map(p => p.index)).toEqual([0, 1, 2])
    layout.placements.forEach((p, i) => {
      expect([p.width, p.length].sort()).toEqual([rooms[i]!.width, rooms[i]!.length].sort())
    })
  })

  it('templates keep the sizes as entered (no 4 × 5 → 5 × 4 surprise in the list)', () => {
    for (const n of [1, 2, 3, 4] as const) {
      const rooms = roomListTemplate(n).map(r => ({ width: r.width!, length: r.length! }))
      layoutRoomList(rooms).placements.forEach((p, i) => {
        expect([p.width, p.length], `template ${n}, room ${i}`).toEqual([rooms[i]!.width, rooms[i]!.length])
      })
    }
  })

  it('a single room is placed at the origin', () => {
    expect(layoutRoomList([{ width: 3, length: 4 }]).placements[0]).toMatchObject({ x: 0, z: 0 })
  })

  it('fits a long narrow room (rotates it instead of failing)', () => {
    const layout = layoutRoomList([{ width: 1, length: 1 }, { width: 1.2, length: 12 }])
    expect(layout.placements).toHaveLength(2)
    expect(layout.width).toBeGreaterThan(0)
  })

  for (const n of [1, 2, 3, 4] as const) {
    it(`template ${n}: no overlaps, everything inside the building, compact`, () => {
      const rooms = roomListTemplate(n).map(r => ({ width: r.width!, length: r.length! }))
      const layout = layoutRoomList(rooms)
      const { placements } = layout
      for (let i = 0; i < placements.length; i++) {
        const p = placements[i]!
        expect(p.x).toBeGreaterThanOrEqual(0)
        expect(p.z).toBeGreaterThanOrEqual(0)
        expect(p.x + p.width).toBeLessThanOrEqual(layout.width + 1e-9)
        expect(p.z + p.length).toBeLessThanOrEqual(layout.length + 1e-9)
        for (let j = i + 1; j < placements.length; j++) {
          expect(isRectanglesIntersecting(bounds(p), bounds(placements[j]!)), `${i} vs ${j}`).toBe(false)
        }
      }
      // Не "кишка" в одну линию: стороны здания отличаются не больше чем в 3 раза.
      const ratio = Math.max(layout.width, layout.length) / Math.min(layout.width, layout.length)
      expect(ratio).toBeLessThan(3)
      // Компактно: комнаты занимают не меньше 75% габарита здания.
      expect(roomListArea(roomListTemplate(n)) / (layout.width * layout.length)).toBeGreaterThan(0.75)
    })
  }

  it('identical rooms pack into a full grid (shared walls, no holes), on the 0.1 m grid', () => {
    const layout = layoutRoomList(Array.from({ length: 4 }, () => ({ width: 3, length: 4 })))
    expect(layout.width * layout.length).toBeCloseTo(48)
    for (const p of layout.placements) {
      expect(Math.round(p.x * 10) / 10).toBe(p.x)
      expect(Math.round(p.z * 10) / 10).toBe(p.z)
    }
  })
})

describe('nextRoomName', () => {
  it('plain label when free, first free number ≥ 2 otherwise', () => {
    expect(nextRoomName(['Кухня'], 'Спальня')).toBe('Спальня')
    expect(nextRoomName(['Спальня'], 'Спальня')).toBe('Спальня 2')
    expect(nextRoomName(['Спальня 1', 'Спальня 2'], 'Спальня')).toBe('Спальня 3')
    expect(nextRoomName(['Спальня', 'Спальня 2'], 'Спальня')).toBe('Спальня 3')
  })
  it('does not treat a different name with the same prefix as numbered', () => {
    expect(nextRoomName(['Спальня детская'], 'Спальня')).toBe('Спальня')
  })
})
