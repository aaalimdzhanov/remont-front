import { describe, expect, it } from 'vitest'
import { countLivingRooms, isRoomListValid, ROOM_TEMPLATE_COUNTS, layoutRoomList, nextRoomName, roomListArea, roomListNames, roomListTemplate, ROOM_LIST_MAX, validateRoomSide, layoutGaps, layoutWalkThroughs } from '~/utils/roomList'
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

describe('layoutGaps', () => {
  const layout = (placements: { x: number, z: number, width: number, length: number }[]) => ({
    width: Math.max(...placements.map(p => p.x + p.width)),
    length: Math.max(...placements.map(p => p.z + p.length)),
    placements: placements.map((p, index) => ({ index, ...p })),
  })

  it('a tight rectangle has no gaps and its outline is the perimeter', () => {
    expect(layoutGaps(layout([{ x: 0, z: 0, width: 4, length: 5 }, { x: 4, z: 0, width: 3, length: 5 }])))
      .toEqual({ emptyArea: 0, enclosedArea: 0, channelArea: 0, outlineLength: 24 })
  })

  it('a narrow strip between two rooms is a channel', () => {
    // 0,5 м между комнатами по всей высоте.
    const g = layoutGaps(layout([{ x: 0, z: 0, width: 3, length: 4 }, { x: 3.5, z: 0, width: 3, length: 4 }]))
    expect(g.channelArea).toBe(2)
  })

  it('an edge notch (L-shaped plan) is neither a channel nor enclosed', () => {
    const g = layoutGaps(layout([{ x: 0, z: 0, width: 4, length: 5 }, { x: 4, z: 0, width: 3, length: 3 }]))
    expect(g).toMatchObject({ emptyArea: 6, enclosedArea: 0, channelArea: 0 })
  })

  it('a hole surrounded by rooms is enclosed', () => {
    const g = layoutGaps(layout([
      { x: 0, z: 0, width: 6, length: 2 },
      { x: 0, z: 2, width: 2, length: 2 },
      { x: 4, z: 2, width: 2, length: 2 },
      { x: 0, z: 4, width: 6, length: 2 },
    ]))
    expect(g.enclosedArea).toBe(4)
  })
})

describe('layoutRoomList — no slits or courtyards', () => {
  it.each([
    ['template 1', roomListTemplate(1)],
    ['template 2', roomListTemplate(2)],
    ['template 3', roomListTemplate(3)],
    ['template 4', roomListTemplate(4)],
    ['odd sizes', [{ width: 4.2, length: 5.3 }, { width: 3.1, length: 3.7 }, { width: 2.4, length: 3.3 }, { width: 1.8, length: 2.1 }, { width: 1.2, length: 5 }]],
    ['8 rooms', [{ width: 6, length: 5 }, { width: 4, length: 4 }, { width: 3.5, length: 4 }, { width: 3, length: 3 }, { width: 3, length: 4 }, { width: 2, length: 3 }, { width: 1.5, length: 2 }, { width: 2, length: 6 }]],
  ])('%s', (_name, entries) => {
    const gaps = layoutGaps(layoutRoomList(entries))
    expect(gaps.channelArea).toBe(0)
    expect(gaps.enclosedArea).toBe(0)
  })

  it('stays fast for the maximum list (20 rooms)', () => {
    const entries = Array.from({ length: 20 }, (_, i) => ({ width: 2 + (i % 4), length: 2.5 + (i % 3) }))
    const started = performance.now()
    layoutRoomList(entries)
    expect(performance.now() - started).toBeLessThan(1500)
  })
})

describe('layoutRoomList — no walk-through bedrooms/bathrooms', () => {
  it.each([1, 2, 3] as const)('template %i: every room is reachable without passing through a bedroom or bathroom', (count) => {
    const entries = roomListTemplate(count)
    expect(layoutWalkThroughs(layoutRoomList(entries), entries.map(e => e.type))).toBe(0)
  })

  it('works without a hallway (living room is the hub)', () => {
    const entries = [
      { type: 'living_room' as const, width: 5, length: 4 },
      { type: 'bedroom' as const, width: 3, length: 4 },
      { type: 'kitchen' as const, width: 3, length: 3 },
      { type: 'bathroom' as const, width: 2, length: 2 },
    ]
    expect(layoutWalkThroughs(layoutRoomList(entries), entries.map(e => e.type))).toBe(0)
  })
})

describe('layoutWalkThroughs', () => {
  const at = (index: number, x: number, z: number, width: number, length: number) => ({ index, x, z, width, length })

  it('counts a kitchen reachable only through a bedroom', () => {
    // коридор | спальня | кухня — в ряд.
    const layout = { width: 8, length: 4, placements: [at(0, 0, 0, 2, 4), at(1, 2, 0, 3, 4), at(2, 5, 0, 3, 4)] }
    expect(layoutWalkThroughs(layout, ['hallway', 'bedroom', 'kitchen'])).toBe(1)
    // То же через гостиную — норма.
    expect(layoutWalkThroughs(layout, ['hallway', 'living_room', 'kitchen'])).toBe(0)
  })

  it('counts an unreachable room (shared wall shorter than a door)', () => {
    const layout = { width: 5, length: 5.5, placements: [at(0, 0, 0, 2, 3), at(1, 2, 2.5, 3, 3)] }
    expect(layoutWalkThroughs(layout, ['hallway', 'bedroom'])).toBe(1)
  })

  it('is 0 without types', () => {
    const layout = { width: 8, length: 4, placements: [at(0, 0, 0, 2, 4), at(1, 2, 0, 3, 4), at(2, 5, 0, 3, 4)] }
    expect(layoutWalkThroughs(layout, [])).toBe(0)
  })
})

// "2 комнаты" в подписях — жилые, как в калькуляторе: шаблон двушки содержит
// 5 помещений (гостиная, спальня, кухня, санузел, коридор), но это 2 комнаты.
describe('countLivingRooms', () => {
  it('counts only living rooms and bedrooms, matching the template size', () => {
    for (const n of ROOM_TEMPLATE_COUNTS) {
      const template = roomListTemplate(n)
      expect(template.length).toBeGreaterThan(n)
      expect(countLivingRooms(template)).toBe(n)
    }
  })

  it('is 0 for a plan with only service rooms', () => {
    expect(countLivingRooms([{ type: 'kitchen' }, { type: 'bathroom' }, { type: 'hallway' }, { type: 'other' }])).toBe(0)
  })
})
