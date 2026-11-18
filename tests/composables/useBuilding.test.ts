import { beforeEach, describe, expect, it } from 'vitest'
import { resetShimState } from '../setup'
import { useBuilding } from '~/composables/useBuilding'

beforeEach(() => {
  resetShimState()
})

// pendingOpeningType — вторая половина того, что Builder.vue сбрасывает на
// каждое переключение 2D/3D (см. activateSelectTool() -> watch(viewMode, ...),
// задание "ИСПРАВИТЬ UX BUILDER В РЕЖИМЕ 3D"). Сам watch — template-уровень
// Builder.vue, недоступен без mount; здесь проверяется гарантия, на которую
// он полагается: cancelPlacingOpening() реально возвращает pendingOpeningType
// в null, откуда бы его ни вызвали.
describe('useBuilding — pendingOpeningType (door/window placement mode, reset when leaving 2D edit tools)', () => {
  it('starts null (no pending opening)', () => {
    const { pendingOpeningType } = useBuilding()
    expect(pendingOpeningType.value).toBeNull()
  })

  it('beginPlacingOpening("door") sets it, cancelPlacingOpening() clears it', () => {
    const { pendingOpeningType, beginPlacingOpening, cancelPlacingOpening } = useBuilding()
    beginPlacingOpening('door')
    expect(pendingOpeningType.value).toBe('door')
    cancelPlacingOpening()
    expect(pendingOpeningType.value).toBeNull()
  })

  it('beginPlacingOpening("window") sets it, cancelPlacingOpening() clears it', () => {
    const { pendingOpeningType, beginPlacingOpening, cancelPlacingOpening } = useBuilding()
    beginPlacingOpening('window')
    expect(pendingOpeningType.value).toBe('window')
    cancelPlacingOpening()
    expect(pendingOpeningType.value).toBeNull()
  })

  it('cancelPlacingOpening() is a safe no-op when nothing is pending (e.g. already in Select)', () => {
    const { pendingOpeningType, cancelPlacingOpening } = useBuilding()
    expect(pendingOpeningType.value).toBeNull()
    cancelPlacingOpening()
    expect(pendingOpeningType.value).toBeNull()
  })
})

describe('useBuilding — createFromRoomList (rooms entered as a list)', () => {
  const rooms = [
    { name: 'Гостиная', type: 'living_room' as const, width: 4, length: 5 },
    { name: 'Кухня', type: 'kitchen' as const, width: 3, length: 3.5 },
    { name: 'Ванная', type: 'bathroom' as const, width: 2, length: 2.5 },
  ]

  it('creates the building, floor with the given ceiling height, and all rooms at once', () => {
    const { createFromRoomList, document, hasBuilding } = useBuilding()
    createFromRoomList({ rooms, ceilingHeight: 2.7 })
    const b = document.value.building
    expect(hasBuilding.value).toBe(true)
    expect(b.floors).toHaveLength(1)
    expect(b.floors[0]!.height).toBeCloseTo(2.7)
    expect(b.rooms.map(r => r.name)).toEqual(['Гостиная', 'Кухня', 'Ванная'])
    expect(b.rooms.map(r => r.type)).toEqual(['living_room', 'kitchen', 'bathroom'])
    expect(new Set(b.rooms.map(r => r.id)).size).toBe(3)
    expect(b.walls.length).toBeGreaterThan(0)
    expect(document.value.calculated.areas.floor).toBeCloseTo(20 + 10.5 + 5, 1)
  })

  it('rooms fit inside the building and do not intersect', () => {
    const { createFromRoomList, document, isRoomIntersecting } = useBuilding()
    createFromRoomList({ rooms, ceilingHeight: 2.7 })
    const b = document.value.building
    for (const room of b.rooms) {
      if (room.geometry.type !== 'rectangle') throw new Error('expected rectangle')
      expect(room.geometry.position.x + room.geometry.width).toBeLessThanOrEqual(b.dimensions.width + 1e-9)
      expect(room.geometry.position.z + room.geometry.length).toBeLessThanOrEqual(b.dimensions.length + 1e-9)
      expect(isRoomIntersecting(room.id)).toBe(false)
    }
  })

  it('is a single undo step back to the empty setup screen', () => {
    const { createFromRoomList, undo, hasBuilding, document, canUndo } = useBuilding()
    createFromRoomList({ rooms, ceilingHeight: 2.7 })
    expect(canUndo.value).toBe(true)
    undo()
    expect(hasBuilding.value).toBe(false)
    expect(document.value.building.rooms).toHaveLength(0)
    expect(canUndo.value).toBe(false)
  })

  it('empty list is a no-op (no history entry)', () => {
    const { createFromRoomList, hasBuilding, canUndo } = useBuilding()
    createFromRoomList({ rooms: [], ceilingHeight: 2.7 })
    expect(hasBuilding.value).toBe(false)
    expect(canUndo.value).toBe(false)
  })
})
