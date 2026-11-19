// Geometry Engine: автоматическая расстановка дверей и окон.
//
// Люди почти не рисуют проёмы (особенно с телефона), а без них план — набор
// глухих коробок, и смета считает двери/окна "по нормам". Поэтому план из
// списка комнат сразу получает правдоподобные проёмы, а на готовом плане их
// можно дорасставить кнопкой. Функция только ДОПОЛНЯЕТ: существующие проёмы
// не трогаются, повторный вызов на результате ничего не добавляет.
//
// Правила:
// - Двери. "Центр" квартиры — коридор (иначе гостиная, иначе самая большая
//   комната). От него строится дерево проходов по общим стенам (Dijkstra):
//   через коридор/гостиную проходить дёшево, через спальню/ванную — дорого,
//   так что спальня соединяется с коридором, а не через другую спальню, если
//   план это позволяет. Комната, уже связанная с центром существующими
//   дверями, новую не получает.
// - Входная дверь — если ни на одной внешней стене двери нет: на внешней
//   стене центра.
// - Окна — в гостиной, спальнях и на кухне без окна: по одному, на самой
//   длинной внешней стене, лучше на внешнем контуре квартиры. Только на
//   стену, из которой "видно улицу": перед ней до края габарита нет других
//   комнат (а не щель или дворик между комнатами).
// На одну стену (сегмент) ставится не больше одного проёма.

import type { Opening, Room, RoomRectangleGeometry, RoomType, Wall } from '~/types/building'
import { snapToGrid } from '~/geometry/snapping'
import { wallLength } from '~/geometry/walls'
import {
  clampOpeningHeight,
  clampOpeningPosition,
  clampOpeningWidth,
  clampSillHeight,
  DEFAULT_DOOR_HEIGHT,
  DEFAULT_DOOR_WIDTH,
  DEFAULT_SILL_HEIGHT,
  DEFAULT_WINDOW_HEIGHT,
  DEFAULT_WINDOW_WIDTH,
} from '~/geometry/openings'

export type PlannedOpening = Omit<Opening, 'id'>

// Стена короче — проём не ставим: дверь 0,9 м в стену 1 м ещё влезает,
// окно на стене меньше метра выглядело бы случайным.
export const AUTO_DOOR_MIN_WALL = 1.0
export const AUTO_WINDOW_MIN_WALL = 1.0
// Отступ окна от углов (с каждой стороны) на короткой стене.
const WINDOW_MARGIN = 0.2

const WINDOW_ROOM_TYPES: ReadonlySet<RoomType> = new Set(['living_room', 'bedroom', 'kitchen'])

// "Цена" прохода ЧЕРЕЗ комнату такого типа в дереве дверей. Та же шкала —
// в оценке раскладки (utils/roomList.ts layoutWalkThroughs).
export const PASS_COST: Record<RoomType, number> = {
  hallway: 0,
  living_room: 1,
  kitchen: 2,
  other: 2,
  bedroom: 4,
  bathroom: 6,
}

const EPSILON = 1e-6

type RectRoom = Room & { geometry: RoomRectangleGeometry }

function isRect(room: Room): room is RectRoom {
  return room.geometry.type === 'rectangle'
}

function area(room: RectRoom): number {
  return room.geometry.width * room.geometry.length
}

export function pickHubRoom(rooms: Room[]): Room | null {
  const rects = rooms.filter(isRect)
  if (rects.length === 0) return null
  const byArea = [...rects].sort((a, b) => area(b) - area(a))
  return byArea.find(r => r.type === 'hallway') ?? byArea.find(r => r.type === 'living_room') ?? byArea[0]!
}

interface Bounds { minX: number, maxX: number, minZ: number, maxZ: number }

function planBounds(rooms: RectRoom[]): Bounds {
  return {
    minX: Math.min(...rooms.map(r => r.geometry.position.x)),
    maxX: Math.max(...rooms.map(r => r.geometry.position.x + r.geometry.width)),
    minZ: Math.min(...rooms.map(r => r.geometry.position.z)),
    maxZ: Math.max(...rooms.map(r => r.geometry.position.z + r.geometry.length)),
  }
}

// Стена на внешнем контуре квартиры (а не во "дворике" между комнатами).
function isOnPerimeter(wall: Wall, b: Bounds): boolean {
  if (Math.abs(wall.start.x - wall.end.x) < EPSILON) {
    return Math.abs(wall.start.x - b.minX) < EPSILON || Math.abs(wall.start.x - b.maxX) < EPSILON
  }
  return Math.abs(wall.start.z - b.minZ) < EPSILON || Math.abs(wall.start.z - b.maxZ) < EPSILON
}

// Перед внешней стеной комнаты (от стены наружу до края габарита, по всей
// длине стены) нет других комнат — окно смотрит на улицу.
function seesOutside(wall: Wall, room: RectRoom, rooms: RectRoom[], b: Bounds): boolean {
  const g = room.geometry
  const vertical = Math.abs(wall.start.x - wall.end.x) < EPSILON
  let area: { x1: number, x2: number, z1: number, z2: number }
  if (vertical) {
    const x = wall.start.x
    const outward = x > g.position.x + g.width / 2 - EPSILON ? 1 : -1
    const [z1, z2] = [Math.min(wall.start.z, wall.end.z), Math.max(wall.start.z, wall.end.z)]
    area = outward > 0 ? { x1: x, x2: b.maxX, z1, z2 } : { x1: b.minX, x2: x, z1, z2 }
  } else {
    const z = wall.start.z
    const outward = z > g.position.z + g.length / 2 - EPSILON ? 1 : -1
    const [x1, x2] = [Math.min(wall.start.x, wall.end.x), Math.max(wall.start.x, wall.end.x)]
    area = outward > 0 ? { x1, x2, z1: z, z2: b.maxZ } : { x1, x2, z1: b.minZ, z2: z }
  }
  return !rooms.some((r) => {
    if (r.id === room.id) return false
    const p = r.geometry.position
    return p.x < area.x2 - EPSILON && p.x + r.geometry.width > area.x1 + EPSILON
      && p.z < area.z2 - EPSILON && p.z + r.geometry.length > area.z1 + EPSILON
  })
}

function door(wall: Wall): PlannedOpening {
  const len = wallLength(wall)
  const width = clampOpeningWidth(DEFAULT_DOOR_WIDTH, len)
  const height = clampOpeningHeight(DEFAULT_DOOR_HEIGHT, wall.height)
  return {
    type: 'door',
    wall_id: wall.id,
    dimensions: { width, height },
    position: { offset: clampOpeningPosition((len - width) / 2, width, len), bottom: 0 },
  }
}

function windowOn(wall: Wall): PlannedOpening {
  const len = wallLength(wall)
  const width = clampOpeningWidth(Math.min(DEFAULT_WINDOW_WIDTH, snapToGrid(len - 2 * WINDOW_MARGIN)), len)
  const height = clampOpeningHeight(DEFAULT_WINDOW_HEIGHT, wall.height)
  return {
    type: 'window',
    wall_id: wall.id,
    dimensions: { width, height },
    position: {
      offset: clampOpeningPosition((len - width) / 2, width, len),
      bottom: clampSillHeight(DEFAULT_SILL_HEIGHT, height, wall.height),
    },
  }
}

// Union-find по комнатам: кто с кем уже связан дверями.
function makeUnion(ids: string[]) {
  const parent = new Map(ids.map(id => [id, id]))
  const find = (id: string): string => {
    let root = id
    while (parent.get(root) !== root) root = parent.get(root)!
    parent.set(id, root)
    return root
  }
  return {
    find,
    union(a: string, b: string) { parent.set(find(a), find(b)) },
  }
}

export function planAutoOpenings(input: { rooms: Room[], walls: Wall[], openings: Opening[] }): PlannedOpening[] {
  const rooms = input.rooms.filter(isRect)
  const hub = pickHubRoom(rooms)
  if (!hub) return []
  const roomById = new Map(rooms.map(r => [r.id, r]))
  const walls = input.walls.filter(w => w.room_ids.every(id => roomById.has(id)))
  const wallById = new Map(walls.map(w => [w.id, w]))
  const bounds = planBounds(rooms)

  const planned: PlannedOpening[] = []
  const busyWalls = new Set(input.openings.map(o => o.wall_id))
  const take = (opening: PlannedOpening) => {
    planned.push(opening)
    busyWalls.add(opening.wall_id)
  }

  // --- Двери между комнатами ---
  const union = makeUnion(rooms.map(r => r.id))
  for (const o of input.openings) {
    const wall = wallById.get(o.wall_id)
    if (o.type === 'door' && wall && wall.room_ids.length >= 2) {
      for (const id of wall.room_ids.slice(1)) union.union(wall.room_ids[0]!, id)
    }
  }

  // Смежность: самая длинная общая стена на каждую пару, где влезает дверь.
  const adjacency = new Map<string, Map<string, Wall>>()
  for (const wall of walls) {
    if (wall.room_ids.length !== 2 || wallLength(wall) < AUTO_DOOR_MIN_WALL - EPSILON) continue
    const [a, b] = wall.room_ids as [string, string]
    for (const [from, to] of [[a, b], [b, a]] as const) {
      const map = adjacency.get(from) ?? new Map<string, Wall>()
      const current = map.get(to)
      if (!current || wallLength(wall) > wallLength(current)) map.set(to, wall)
      adjacency.set(from, map)
    }
  }

  // Dijkstra от центра; комнат ≤ 20 — хватает простого перебора.
  const dist = new Map<string, number>([[hub.id, 0]])
  const via = new Map<string, Wall>()
  const done = new Set<string>()
  const order: string[] = []
  while (true) {
    let current: string | null = null
    for (const [id, d] of dist) {
      if (!done.has(id) && (current === null || d < dist.get(current)!)) current = id
    }
    if (current === null) break
    done.add(current)
    order.push(current)
    const cost = dist.get(current)! + PASS_COST[roomById.get(current)!.type] + 1
    for (const [next, wall] of adjacency.get(current) ?? []) {
      if (done.has(next)) continue
      if (!dist.has(next) || cost < dist.get(next)!) {
        dist.set(next, cost)
        via.set(next, wall)
      }
    }
  }

  for (const id of order) {
    if (id === hub.id || union.find(id) === union.find(hub.id)) continue
    const wall = via.get(id)!
    if (busyWalls.has(wall.id)) continue
    take(door(wall))
    union.union(wall.room_ids[0]!, wall.room_ids[1]!)
  }

  // Внешние стены комнаты: контур квартиры первым, затем по длине.
  const exteriorWallsOf = (roomId: string, minLength: number) => walls
    .filter(w => w.room_ids.length === 1 && w.room_ids[0] === roomId && !busyWalls.has(w.id) && wallLength(w) >= minLength - EPSILON)
    .sort((a, b) => Number(isOnPerimeter(b, bounds)) - Number(isOnPerimeter(a, bounds)) || wallLength(b) - wallLength(a))

  // --- Входная дверь ---
  const hasEntrance = input.openings.some((o) => {
    const wall = wallById.get(o.wall_id)
    return o.type === 'door' && wall?.room_ids.length === 1
  })
  if (!hasEntrance) {
    const wall = exteriorWallsOf(hub.id, AUTO_DOOR_MIN_WALL)[0]
    if (wall) take(door(wall))
  }

  // --- Окна ---
  const withWindow = new Set<string>()
  for (const o of input.openings) {
    if (o.type === 'window') wallById.get(o.wall_id)?.room_ids.forEach(id => withWindow.add(id))
  }
  for (const room of rooms) {
    if (!WINDOW_ROOM_TYPES.has(room.type) || withWindow.has(room.id)) continue
    const wall = exteriorWallsOf(room.id, AUTO_WINDOW_MIN_WALL).find(w => seesOutside(w, room, rooms, bounds))
    if (wall) take(windowOn(wall))
  }

  return planned
}
