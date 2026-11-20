import { beforeEach, describe, expect, it } from 'vitest'
import { PLAN_FREE_MARGIN } from '~/geometry/pushResize'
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

  it('the plan comes with doors and windows (same undo step)', () => {
    const { createFromRoomList, document, undo, missingAutoOpeningsCount } = useBuilding()
    createFromRoomList({ rooms, ceilingHeight: 2.7 })
    const openings = document.value.building.openings
    expect(openings.some(o => o.type === 'door')).toBe(true)
    expect(openings.some(o => o.type === 'window')).toBe(true)
    expect(new Set(openings.map(o => o.id)).size).toBe(openings.length)
    expect(document.value.calculated.statistics.doorCount + document.value.calculated.statistics.windowCount).toBe(openings.length)
    expect(missingAutoOpeningsCount.value).toBe(0)
    undo()
    expect(document.value.building.openings).toHaveLength(0)
  })

  it('history keeps working after deleting an opening (no DataCloneError on the next action)', () => {
    const { createFromRoomList, document, removeOpening, renameProject, undo } = useBuilding()
    createFromRoomList({ rooms, ceilingHeight: 2.7 })
    const [first] = document.value.building.openings
    removeOpening(first!.id)
    expect(() => removeOpening(document.value.building.openings[0]!.id)).not.toThrow()
    undo()
    expect(document.value.building.openings.some(o => o.id === first!.id)).toBe(false)
    expect(() => renameProject('x')).not.toThrow()
  })

  it('addAutoOpenings fills in what was removed, as one undo step', () => {
    const { createFromRoomList, document, addAutoOpenings, removeOpening, undo, missingAutoOpeningsCount } = useBuilding()
    createFromRoomList({ rooms, ceilingHeight: 2.7 })
    const total = document.value.building.openings.length
    for (const o of [...document.value.building.openings]) removeOpening(o.id)
    expect(missingAutoOpeningsCount.value).toBe(total)
    addAutoOpenings()
    expect(document.value.building.openings).toHaveLength(total)
    expect(missingAutoOpeningsCount.value).toBe(0)
    undo()
    expect(document.value.building.openings).toHaveLength(0)
  })

  it('empty list is a no-op (no history entry)', () => {
    const { createFromRoomList, hasBuilding, canUndo } = useBuilding()
    createFromRoomList({ rooms: [], ceilingHeight: 2.7 })
    expect(hasBuilding.value).toBe(false)
    expect(canUndo.value).toBe(false)
  })
})

describe('useBuilding — room list panel (resizeRoomInPlan / addRoomToPlan)', () => {
  const rooms = [
    { name: 'Гостиная', type: 'living_room' as const, width: 4, length: 5 },
    { name: 'Кухня', type: 'kitchen' as const, width: 3, length: 3.5 },
    { name: 'Ванная', type: 'bathroom' as const, width: 2, length: 2.5 },
  ]

  it('resizeRoomInPlan grows a room without overlapping neighbours, building grows with it', () => {
    const b = useBuilding()
    b.createFromRoomList({ rooms, ceilingHeight: 2.7 })
    const before = { ...b.document.value.building.dimensions }
    const living = b.document.value.building.rooms[0]!
    b.resizeRoomInPlan(living.id, 6, 7)
    const g = b.document.value.building.rooms[0]!.geometry
    expect(g.type === 'rectangle' && [g.width, g.length]).toEqual([6, 7])
    for (const room of b.document.value.building.rooms) expect(b.isRoomIntersecting(room.id), room.name).toBe(false)
    const after = b.document.value.building.dimensions
    expect(after.width * after.length).toBeGreaterThan(before.width * before.length)
    for (const room of b.document.value.building.rooms) {
      if (room.geometry.type !== 'rectangle') continue
      expect(room.geometry.position.x + room.geometry.width).toBeLessThanOrEqual(after.width + 1e-9)
      expect(room.geometry.position.z + room.geometry.length).toBeLessThanOrEqual(after.length + 1e-9)
    }
  })

  it('resizeRoomInPlan is one undo step; same size is a no-op', () => {
    const b = useBuilding()
    b.createFromRoomList({ rooms, ceilingHeight: 2.7 })
    const snapshot = JSON.parse(JSON.stringify(b.document.value.building.rooms)) as typeof b.document.value.building.rooms
    const first = snapshot[0]!
    if (first.geometry.type !== 'rectangle') throw new Error('expected rectangle')
    b.resizeRoomInPlan(first.id, first.geometry.width, first.geometry.length) // тот же размер
    expect(b.canUndo.value).toBe(true) // только createFromRoomList
    b.resizeRoomInPlan(first.id, 6, 6)
    b.undo()
    expect(b.document.value.building.rooms).toEqual(snapshot)
    expect(b.hasBuilding.value).toBe(true)
  })

  it('addRoomToPlan appends a room to the right without overlaps and grows the building', () => {
    const b = useBuilding()
    b.createFromRoomList({ rooms, ceilingHeight: 2.7 })
    const width = b.document.value.building.dimensions.width
    b.addRoomToPlan({ name: 'Спальня', type: 'bedroom', width: 3, length: 3 })
    const added = b.document.value.building.rooms.at(-1)!
    expect(added).toMatchObject({ name: 'Спальня', type: 'bedroom' })
    // Справа от комнат (не от края холста), по верхнему краю плана; холст
    // растёт так, что справа снова остаётся свободное поле.
    expect(added.geometry.type === 'rectangle' && added.geometry.position).toEqual({ x: width - PLAN_FREE_MARGIN, z: PLAN_FREE_MARGIN })
    expect(b.document.value.building.dimensions.width).toBeCloseTo(width + 3)
    expect(b.isRoomIntersecting(added.id)).toBe(false)
    expect(b.selectedRoomId.value).toBeNull()
  })

  it('a plan from the room list gets free space around it, so rooms can be rearranged', () => {
    const b = useBuilding()
    b.createFromRoomList({ rooms, ceilingHeight: 2.7 })
    const { width, length } = b.document.value.building.dimensions
    const rects = b.document.value.building.rooms.map(r => r.geometry.type === 'rectangle' ? r.geometry : null).filter(g => g !== null)
    const minX = Math.min(...rects.map(g => g!.position.x))
    const minZ = Math.min(...rects.map(g => g!.position.z))
    const maxX = Math.max(...rects.map(g => g!.position.x + g!.width))
    const maxZ = Math.max(...rects.map(g => g!.position.z + g!.length))
    expect(minX).toBeCloseTo(PLAN_FREE_MARGIN)
    expect(minZ).toBeCloseTo(PLAN_FREE_MARGIN)
    expect(width - maxX).toBeCloseTo(PLAN_FREE_MARGIN)
    expect(length - maxZ).toBeCloseTo(PLAN_FREE_MARGIN)
  })

  it('ensurePlanFreeSpace grows the canvas after a room is dragged past the edge', () => {
    const b = useBuilding()
    b.createFromRoomList({ rooms, ceilingHeight: 2.7 })
    const { width } = b.document.value.building.dimensions
    const room = b.document.value.building.rooms[0]!
    const g = room.geometry as { width: number }
    b.moveRoom(room.id, width - g.width + 2, PLAN_FREE_MARGIN) // на 2 м за правый край
    b.ensurePlanFreeSpace()
    expect(b.document.value.building.dimensions.width).toBeCloseTo(width + 2 + PLAN_FREE_MARGIN)
  })
})
