import { describe, expect, it } from 'vitest'
import type { Floor, Opening, Room, RoomType } from '~/types/building'
import { generateWallsFromRooms, wallLength } from '~/geometry/walls'
import { isOpeningInsideWall } from '~/geometry/openings'
import { pickHubRoom, planAutoOpenings, type PlannedOpening } from '~/geometry/autoOpenings'
import { layoutRoomList, roomListTemplate } from '~/utils/roomList'

const floors: Floor[] = [{ id: 'floor-001', number: 1, elevation: 0, height: 2.7 }]

function rect(id: string, type: RoomType, x: number, z: number, width: number, length: number): Room {
  return { id, floor_id: 'floor-001', name: id, type, geometry: { type: 'rectangle', width, length, position: { x, z }, rotation: 0 } }
}

function plan(rooms: Room[], openings: Opening[] = []) {
  const walls = generateWallsFromRooms(rooms, floors)
  return { rooms, walls, openings }
}

function withIds(planned: PlannedOpening[], start = 0): Opening[] {
  return planned.map((o, i) => ({ id: `auto-${start + i}`, ...o }))
}

function wallOf(input: ReturnType<typeof plan>, o: PlannedOpening) {
  return input.walls.find(w => w.id === o.wall_id)!
}

const doorsBetween = (input: ReturnType<typeof plan>, planned: PlannedOpening[]) => planned
  .filter(o => o.type === 'door' && wallOf(input, o).room_ids.length === 2)
  .map(o => [...wallOf(input, o).room_ids].sort().join('+'))
  .sort()

describe('planAutoOpenings', () => {
  it('returns nothing for an empty plan', () => {
    expect(planAutoOpenings(plan([]))).toEqual([])
  })

  it('connects bedrooms to the hallway rather than through each other', () => {
    // Коридор слева во всю высоту, две спальни справа друг над другом.
    const input = plan([
      rect('hall', 'hallway', 0, 0, 2, 6),
      rect('b1', 'bedroom', 2, 0, 3, 3),
      rect('b2', 'bedroom', 2, 3, 3, 3),
    ])
    const planned = planAutoOpenings(input)
    expect(doorsBetween(input, planned)).toEqual(['b1+hall', 'b2+hall'])
  })

  it('adds one entrance door on the hub and windows only in living/bed/kitchen rooms', () => {
    const input = plan([
      rect('hall', 'hallway', 0, 0, 2, 6),
      rect('b1', 'bedroom', 2, 0, 3, 3),
      rect('bath', 'bathroom', 2, 3, 3, 3),
    ])
    const planned = planAutoOpenings(input)
    const entrances = planned.filter(o => o.type === 'door' && wallOf(input, o).room_ids.length === 1)
    expect(entrances).toHaveLength(1)
    expect(wallOf(input, entrances[0]!).room_ids).toEqual(['hall'])
    const windowRooms = planned.filter(o => o.type === 'window').map(o => wallOf(input, o).room_ids[0])
    expect(windowRooms).toEqual(['b1'])
  })

  it('puts a window on the apartment perimeter, not into a gap between rooms', () => {
    // Спальня 3×3 в углу; справа от неё — дыра (кухня ниже шире спальни).
    const input = plan([
      rect('hall', 'hallway', 0, 0, 2, 6),
      rect('b1', 'bedroom', 2, 0, 3, 3),
      rect('k', 'kitchen', 2, 3, 5, 3),
    ])
    const planned = planAutoOpenings(input)
    const bedroomWindow = planned.find(o => o.type === 'window' && wallOf(input, o).room_ids[0] === 'b1')!
    const wall = wallOf(input, bedroomWindow)
    // Верхняя стена спальни (z = 0) — контур; правая (x = 5) смотрит в дыру.
    expect(wall.start.z).toBe(0)
    expect(wall.end.z).toBe(0)
  })

  it('never puts a window into a slit between rooms', () => {
    // Спальня зажата: сверху коридор, снизу ванная, слева и справа — щели
    // 0,5 м до кухни и другой комнаты. Наружу не смотрит ни одна стена.
    const input = plan([
      rect('hall', 'hallway', 0, 0, 10, 2),
      rect('k', 'kitchen', 0, 2, 3, 4),
      rect('b', 'bedroom', 3.5, 2, 3, 4),
      rect('o', 'other', 7, 2, 3, 4),
      rect('bath', 'bathroom', 0, 6, 10, 2),
    ])
    const windows = planAutoOpenings(input).filter(o => o.type === 'window').map(o => wallOf(input, o).room_ids[0])
    expect(windows).not.toContain('b')
    expect(windows).toContain('k')
  })

  it('does not add doors where an existing door already connects the room', () => {
    const rooms = [
      rect('hall', 'hallway', 0, 0, 2, 6),
      rect('b1', 'bedroom', 2, 0, 3, 3),
      rect('b2', 'bedroom', 2, 3, 3, 3),
    ]
    const first = plan(rooms)
    const sharedB1 = first.walls.find(w => [...w.room_ids].sort().join('+') === 'b1+hall')!
    const existing: Opening = { id: 'door-001', type: 'door', wall_id: sharedB1.id, dimensions: { width: 0.9, height: 2.1 }, position: { offset: 1, bottom: 0 } }
    const input = plan(rooms, [existing])
    expect(doorsBetween(input, planAutoOpenings(input))).toEqual(['b2+hall'])
  })

  it('skips shared walls too short for a door', () => {
    // Комнаты соприкасаются лишь на 0,5 м.
    const input = plan([
      rect('hall', 'hallway', 0, 0, 2, 3),
      rect('b1', 'bedroom', 2, 2.5, 3, 3),
    ])
    expect(doorsBetween(input, planAutoOpenings(input))).toEqual([])
  })

  it('is idempotent: a second pass on the result adds nothing', () => {
    const rooms = layoutRoomList(roomListTemplate(3)).placements.map((p, i) => {
      const entry = roomListTemplate(3)[p.index]!
      return rect(`r${i}`, entry.type, p.x, p.z, p.width, p.length)
    })
    const input = plan(rooms)
    const planned = planAutoOpenings(input)
    expect(planned.length).toBeGreaterThan(0)
    expect(planAutoOpenings(plan(rooms, withIds(planned)))).toEqual([])
  })

  it.each([1, 2, 3, 4] as const)('template %i: every room reachable through doors, openings fit their walls, one per wall', (count) => {
    const entries = roomListTemplate(count)
    const layout = layoutRoomList(entries)
    const rooms = layout.placements.map(p => rect(`r${p.index}`, entries[p.index]!.type, p.x, p.z, p.width, p.length))
    const input = plan(rooms)
    const planned = planAutoOpenings(input)

    const wallIds = planned.map(o => o.wall_id)
    expect(new Set(wallIds).size).toBe(wallIds.length)
    for (const o of withIds(planned)) {
      const wall = input.walls.find(w => w.id === o.wall_id)!
      expect(isOpeningInsideWall(o, wallLength(wall))).toBe(true)
      expect(o.position.bottom + o.dimensions.height).toBeLessThanOrEqual(wall.height + 1e-9)
    }

    // Связность: от центра по дверям доходим до каждой комнаты, у которой
    // есть общая стена ≥ 1 м хоть с кем-то.
    const hub = pickHubRoom(rooms)!
    const links = planned.filter(o => o.type === 'door').map(o => wallOf(input, o).room_ids).filter(ids => ids.length === 2)
    const reached = new Set([hub.id])
    let grew = true
    while (grew) {
      grew = false
      for (const [a, b] of links as [string, string][]) {
        if (reached.has(a) !== reached.has(b)) {
          reached.add(a)
          reached.add(b)
          grew = true
        }
      }
    }
    const connectable = rooms.filter(r => input.walls.some(w => w.room_ids.length === 2 && w.room_ids.includes(r.id) && wallLength(w) >= 1))
    for (const r of connectable) expect(reached.has(r.id), r.name).toBe(true)

    const windowRooms = new Set(planned.filter(o => o.type === 'window').map(o => wallOf(input, o).room_ids[0]))
    for (const r of rooms) {
      if (r.type === 'bathroom' || r.type === 'hallway') expect(windowRooms.has(r.id)).toBe(false)
    }
  })
})

describe('pickHubRoom', () => {
  it('prefers the hallway, then the living room, then the largest room', () => {
    expect(pickHubRoom([rect('l', 'living_room', 0, 0, 5, 5), rect('h', 'hallway', 5, 0, 1, 2)])!.id).toBe('h')
    expect(pickHubRoom([rect('b', 'bedroom', 0, 0, 5, 5), rect('l', 'living_room', 5, 0, 3, 3)])!.id).toBe('l')
    expect(pickHubRoom([rect('b', 'bedroom', 0, 0, 3, 3), rect('k', 'kitchen', 3, 0, 4, 4)])!.id).toBe('k')
  })
})
