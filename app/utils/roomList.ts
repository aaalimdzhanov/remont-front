// Ввод комнат списком ("Кухня 3 × 4") вместо рисования — первый экран
// конструктора. План строится из списка сам: комнаты раскладываются
// прямоугольниками рядами, соседние делят стену (стены — производная от
// комнат, см. generateWallsFromRooms). После этого план — обычный Building
// JSON: его можно двигать, дорисовывать, ставить двери и окна.
//
// Чистые функции (без useI18n/useState): тестируются в vitest node.
import type { RoomType } from '~/types/building'
import { MIN_ROOM_SIZE } from '~/geometry/snapping'
import { AUTO_DOOR_MIN_WALL, PASS_COST } from '~/geometry/autoOpenings'

// "Комнаты" в подписях ("2 комнаты") — жилые, как в "2-комнатной квартире":
// кухня, санузел и коридор не считаются. Иначе типовая двушка из шаблона
// показывалась как "5 комнат", а в калькуляторе человек выбирал "2".
const LIVING_ROOM_TYPES: ReadonlySet<RoomType> = new Set(['living_room', 'bedroom'])

export function countLivingRooms(rooms: readonly { type: RoomType }[]): number {
  return rooms.filter(r => LIVING_ROOM_TYPES.has(r.type)).length
}

export const ROOM_LIST_TYPES: readonly RoomType[] = ['living_room', 'bedroom', 'kitchen', 'bathroom', 'hallway', 'other']

export const ROOM_SIDE_MIN = MIN_ROOM_SIZE
export const ROOM_SIDE_MAX = 30
export const ROOM_LIST_MAX = 20
export const CEILING_MIN = 2
export const CEILING_MAX = 5
export const DEFAULT_CEILING_HEIGHT = 2.7

export interface RoomListEntry {
  type: RoomType
  width: number | null
  length: number | null
}

export type RoomSideError = 'required' | 'tooSmall' | 'tooLarge'

export function validateRoomSide(value: number | null): RoomSideError | null {
  if (value === null || !Number.isFinite(value)) return 'required'
  if (value < ROOM_SIDE_MIN) return 'tooSmall'
  if (value > ROOM_SIDE_MAX) return 'tooLarge'
  return null
}

export function isValidCeilingHeight(value: number | null): value is number {
  return value !== null && Number.isFinite(value) && value >= CEILING_MIN && value <= CEILING_MAX
}

export function isRoomListValid(entries: readonly RoomListEntry[], ceiling: number | null): boolean {
  if (entries.length === 0 || entries.length > ROOM_LIST_MAX) return false
  if (!isValidCeilingHeight(ceiling)) return false
  return entries.every(e => validateRoomSide(e.width) === null && validateRoomSide(e.length) === null)
}

// Шаблоны типовых квартир — стартовое заполнение списка: человек правит
// цифры, а не вспоминает, из чего состоит квартира. 4 = "4 и больше".
const TEMPLATE_BASE: RoomListEntry[] = [
  { type: 'living_room', width: 4, length: 5 },
  { type: 'kitchen', width: 3, length: 3.5 },
  { type: 'bathroom', width: 2, length: 2.5 },
  { type: 'hallway', width: 1.5, length: 4 },
]
const TEMPLATE_BEDROOMS: RoomListEntry[] = [
  { type: 'bedroom', width: 3.5, length: 4 },
  { type: 'bedroom', width: 3, length: 4 },
  { type: 'bedroom', width: 3, length: 3.5 },
]

export const ROOM_TEMPLATE_COUNTS = [1, 2, 3, 4] as const
export type RoomTemplateCount = typeof ROOM_TEMPLATE_COUNTS[number]

export function roomListTemplate(rooms: RoomTemplateCount): RoomListEntry[] {
  const [living, ...rest] = TEMPLATE_BASE
  const bedrooms = TEMPLATE_BEDROOMS.slice(0, rooms - 1)
  return [living!, ...bedrooms, ...rest].map(e => ({ ...e }))
}

// Имена комнат: тип + номер, только если таких несколько ("Спальня 1",
// "Спальня 2", но просто "Кухня").
export function roomListNames(types: readonly RoomType[], label: (type: RoomType) => string): string[] {
  const total = new Map<RoomType, number>()
  for (const type of types) total.set(type, (total.get(type) ?? 0) + 1)
  const seen = new Map<RoomType, number>()
  return types.map((type) => {
    const index = (seen.get(type) ?? 0) + 1
    seen.set(type, index)
    return (total.get(type) ?? 0) > 1 ? `${label(type)} ${index}` : label(type)
  })
}

export function roomListArea(entries: readonly RoomListEntry[]): number {
  let sum = 0
  for (const e of entries) {
    if (validateRoomSide(e.width) === null && validateRoomSide(e.length) === null) sum += e.width! * e.length!
  }
  return round1(sum)
}

export interface RoomPlacement {
  index: number
  x: number
  z: number
  width: number
  length: number
}

export interface RoomListLayout {
  width: number
  length: number
  placements: RoomPlacement[]
}

function round1(value: number): number {
  return Math.round(value * 10) / 10
}

// Раскладка skyline (bottom-left): комнаты от большей к меньшей, каждая
// встаёт в самое низкое свободное место по "линии горизонта" уже
// поставленных, при необходимости повёрнутой на 90° (для сметы ориентация
// "3 × 4" или "4 × 3" не важна). Так пустоты под короткими комнатами
// заполняются следующими, а соседи касаются стенами — стена общая. Это не
// попытка угадать настоящую планировку, а компактная стартовая схема, которую
// можно поправить перетаскиванием. placements — в исходном порядке списка.
interface SkySegment { x: number, width: number, top: number }

// type — необязателен: с ним раскладка ещё и избегает планов, где в комнату
// можно попасть только через спальню или ванную (layoutWalkThroughs).
export function layoutRoomList(entries: readonly { width: number, length: number, type?: RoomType }[]): RoomListLayout {
  if (entries.length === 0) return { width: 0, length: 0, placements: [] }
  const types = entries.map(e => e.type)
  const rooms: PackRoom[] = entries.map((e, index) => ({ index, width: round1(e.width), length: round1(e.length) }))
  const totalArea = rooms.reduce((s, r) => s + r.width * r.length, 0)
  // Ширина "коробки" перебирается: жадная упаковка при одной ширине может
  // оставить дыру, а комнат в квартире немного — 20–30 прогонов ничего не
  // стоят. Не уже самой узкой стороны любой комнаты (иначе её некуда
  // поставить даже повёрнутой).
  const minFit = Math.max(...rooms.map(r => Math.min(r.width, r.length)))
  const from = Math.max(minFit, Math.sqrt(totalArea) * 0.7)
  const to = Math.max(from, Math.sqrt(totalArea) * 1.6)
  // Поворот комнаты ("4 × 5" → "5 × 4") уплотняет план, но человек потом
  // видит в списке не те цифры, что вводил. Поэтому повёрнутая раскладка
  // берётся, только если она заметно (>20%) компактнее раскладки как введено.
  const asEntered = bestPacking(rooms, types, from, to, false)
  const rotated = bestPacking(rooms, types, from, to, true)
  return rotated.score < asEntered.score * 0.8 ? rotated.layout : asEntered.layout
}

type PackRoom = { index: number, width: number, length: number }

// Порядки, в которых комнаты ставятся в раскладку: жадная упаковка сильно
// зависит от порядка, а комнат немного — перебрать несколько дёшево.
const PACK_ORDERS: ((a: PackRoom, b: PackRoom) => number)[] = [
  (a, b) => b.width * b.length - a.width * a.length,
  (a, b) => Math.max(b.width, b.length) - Math.max(a.width, a.length) || b.width * b.length - a.width * a.length,
  (a, b) => b.width - a.width || b.length - a.length,
  (a, b) => b.length - a.length || b.width - a.width,
  (a, b) => Math.min(b.width, b.length) - Math.min(a.width, a.length) || b.width * b.length - a.width * a.length,
]

// Куда ставить комнату на линии горизонта: 'top' — туда, где её верх
// окажется ниже всего (плотнее по высоте); 'bottom' — на самый низкий
// уровень (классический bottom-left, лучше заполняет ступеньки).
type PackRule = 'top' | 'bottom'

// Оценка раскладки (меньше — лучше): габарит, штраф за вытянутость и —
// главное — за щели между комнатами и закрытые дворики (layoutGaps): они
// выглядят как ошибка плана, а выемка по краю — нормальная форма квартиры.
// Вес длины контура: мягкий ориентир на компактную форму без лишних выступов.
const OUTLINE_WEIGHT = 1.5

// Проходная спальня/ванная стоит как ~12 м² лишнего габарита: лучше чуть
// менее компактный план, чем кухня, в которую идут через спальню.
const WALK_THROUGH_WEIGHT = 12

export function layoutScore(layout: RoomListLayout, types: readonly (RoomType | undefined)[] = []): number {
  const ratio = Math.max(layout.width, layout.length) / Math.min(layout.width, layout.length)
  const gaps = layoutGaps(layout)
  return layout.width * layout.length * (1 + 0.15 * Math.max(0, ratio - 1.5))
    + 4 * gaps.channelArea + 4 * gaps.enclosedArea
    + OUTLINE_WEIGHT * (gaps.outlineLength - 2 * (layout.width + layout.length))
    + WALK_THROUGH_WEIGHT * layoutWalkThroughs(layout, types)
}

// Сколько комнат в раскладке достижимы только "через спальню/ванную" (или
// недостижимы вовсе), если вести двери так же, как geometry/autoOpenings:
// от коридора (иначе гостиной, иначе самой большой комнаты) по общим стенам
// ≥ AUTO_DOOR_MIN_WALL, дешевле всего через коридор/гостиную. Без типов — 0.
const PRIVATE_ROOM_TYPES: ReadonlySet<RoomType> = new Set(['bedroom', 'bathroom'])

export function layoutWalkThroughs(layout: RoomListLayout, types: readonly (RoomType | undefined)[]): number {
  const rooms = layout.placements.filter(p => types[p.index] !== undefined)
  if (rooms.length < 2) return 0
  const typeOf = (p: RoomPlacement) => types[p.index]!
  const area = (p: RoomPlacement) => p.width * p.length
  const byArea = [...rooms].sort((a, b) => area(b) - area(a))
  const hub = byArea.find(p => typeOf(p) === 'hallway') ?? byArea.find(p => typeOf(p) === 'living_room') ?? byArea[0]!

  const overlap = (a1: number, a2: number, b1: number, b2: number) => Math.min(a2, b2) - Math.max(a1, b1)
  const touch = (a: number, b: number) => Math.abs(a - b) < 1e-6
  const adjacent = (a: RoomPlacement, b: RoomPlacement) => {
    if (touch(a.x + a.width, b.x) || touch(b.x + b.width, a.x)) {
      return overlap(a.z, a.z + a.length, b.z, b.z + b.length) >= AUTO_DOOR_MIN_WALL - 1e-6
    }
    if (touch(a.z + a.length, b.z) || touch(b.z + b.length, a.z)) {
      return overlap(a.x, a.x + a.width, b.x, b.x + b.width) >= AUTO_DOOR_MIN_WALL - 1e-6
    }
    return false
  }

  const dist = new Map<RoomPlacement, number>([[hub, 0]])
  const parent = new Map<RoomPlacement, RoomPlacement>()
  const done = new Set<RoomPlacement>()
  while (true) {
    let current: RoomPlacement | null = null
    for (const [p, d] of dist) {
      if (!done.has(p) && (current === null || d < dist.get(current)!)) current = p
    }
    if (current === null) break
    done.add(current)
    const cost = dist.get(current)! + PASS_COST[typeOf(current)] + 1
    for (const next of rooms) {
      if (done.has(next) || !adjacent(current, next)) continue
      if (!dist.has(next) || cost < dist.get(next)!) {
        dist.set(next, cost)
        parent.set(next, current)
      }
    }
  }

  let count = 0
  for (const p of rooms) {
    if (p === hub) continue
    const via = parent.get(p)
    if (!via || PRIVATE_ROOM_TYPES.has(typeOf(via))) count++
  }
  return count
}

function bestPacking(rooms: readonly PackRoom[], types: readonly (RoomType | undefined)[], from: number, to: number, allowRotate: boolean) {
  let best: { layout: RoomListLayout, score: number } | null = null
  for (const order of PACK_ORDERS) {
    const sorted = [...rooms].sort((a, b) => order(a, b) || a.index - b.index)
    for (const rule of ['top', 'bottom'] as const) {
      for (let w = from; w <= to + 1e-6; w += 0.25) {
        const layout = packSkyline(sorted, round1(w), allowRotate, rule)
        if (!layout) continue
        const score = layoutScore(layout, types)
        if (!best || score < best.score - 1e-6) best = { layout, score }
      }
    }
  }
  // Без поворота комната шире любой пробной коробки могла не влезть ни разу —
  // тогда эта раскладка "бесконечно плохая", выберется повёрнутая.
  return best ?? { layout: { width: 0, length: 0, placements: [] }, score: Infinity }
}

// rooms — уже в порядке расстановки.
function packSkyline(rooms: readonly PackRoom[], boxWidth: number, allowRotate: boolean, rule: PackRule): RoomListLayout | null {
  let sky: SkySegment[] = [{ x: 0, width: boxWidth, top: 0 }]
  const placements: RoomPlacement[] = []

  for (const room of rooms) {
    let best: { x: number, z: number, width: number, length: number } | null = null
    const orientations: [number, number][] = !allowRotate || room.width === room.length
      ? [[room.width, room.length]]
      : [[room.width, room.length], [room.length, room.width]]
    for (const [w, l] of orientations) {
      for (const seg of sky) {
        const x = seg.x
        if (x + w > boxWidth + 1e-6) continue
        // Комната ложится на самый высокий сегмент под своей шириной.
        let z = 0
        for (const other of sky) {
          if (other.x < x + w - 1e-6 && other.x + other.width > x + 1e-6) z = Math.max(z, other.top)
        }
        const key = rule === 'top' ? round1(z + l) : z
        const bestKey = !best ? Infinity : rule === 'top' ? round1(best.z + best.length) : best.z
        if (key < bestKey - 1e-6 || (best && Math.abs(key - bestKey) < 1e-6 && x < best.x - 1e-6)) {
          best = { x, z, width: w, length: l }
        }
      }
    }
    // С поворотом boxWidth ≥ minFit гарантирует, что комната влезает; без
    // поворота широкая комната может не влезть в узкую коробку.
    if (!best) return null
    const placed = best
    placements.push({ index: room.index, ...placed })
    sky = raiseSkyline(sky, placed.x, placed.width, round1(placed.z + placed.length))
  }

  placements.sort((a, b) => a.index - b.index)
  const width = round1(Math.max(...placements.map(p => p.x + p.width)))
  const length = round1(Math.max(...placements.map(p => p.z + p.length)))
  return { width, length, placements }
}

// Поднимает участок [x, x + width) линии горизонта до top, соседние
// сегменты обрезаются; одинаковые по высоте соседи склеиваются.
function raiseSkyline(sky: SkySegment[], x: number, width: number, top: number): SkySegment[] {
  const end = round1(x + width)
  const next: SkySegment[] = []
  for (const seg of sky) {
    const segEnd = round1(seg.x + seg.width)
    if (segEnd <= x + 1e-6 || seg.x >= end - 1e-6) {
      next.push(seg)
      continue
    }
    if (seg.x < x - 1e-6) next.push({ x: seg.x, width: round1(x - seg.x), top: seg.top })
    if (segEnd > end + 1e-6) next.push({ x: end, width: round1(segEnd - end), top: seg.top })
  }
  next.push({ x, width: round1(width), top })
  next.sort((a, b) => a.x - b.x)
  const merged: SkySegment[] = []
  for (const seg of next) {
    const last = merged[merged.length - 1]
    if (last && Math.abs(last.top - seg.top) < 1e-6 && Math.abs(last.x + last.width - seg.x) < 1e-6) {
      last.width = round1(last.width + seg.width)
    } else {
      merged.push({ ...seg })
    }
  }
  return merged
}

// Пустоты внутри габарита раскладки — то, что делает план "не похожим на
// квартиру":
// - enclosedArea: закрытые "дворики" — пустота, со всех сторон окружённая
//   комнатами (до края габарита не дойти);
// - channelArea: щели — пустота, зажатая между двумя комнатами уже чем
//   LAYOUT_CHANNEL_MAX (полоса 0,5 м между ванной и кухней).
// Выемка по краю (комнаты разной глубины, Г-образный план) — нормальная
// форма квартиры, сюда не входит (только в emptyArea).
// Считается на сжатой сетке по рёбрам комнат: ячеек ≤ (2n+1)², точно, без
// растра.
export const LAYOUT_CHANNEL_MAX = 1.2

export interface LayoutGaps {
  emptyArea: number
  enclosedArea: number
  channelArea: number
  // Длина внешнего контура комнат (граница "комната | пусто/снаружи"):
  // у прямоугольника — его периметр, каждая выемка его удлиняет.
  outlineLength: number
}

export function layoutGaps(layout: RoomListLayout): LayoutGaps {
  const { placements } = layout
  if (placements.length === 0) return { emptyArea: 0, enclosedArea: 0, channelArea: 0, outlineLength: 0 }
  const uniq = (values: number[]) => [...new Set(values.map(round1))].sort((a, b) => a - b)
  const xs = uniq([0, layout.width, ...placements.flatMap(p => [p.x, p.x + p.width])])
  const zs = uniq([0, layout.length, ...placements.flatMap(p => [p.z, p.z + p.length])])
  const nx = xs.length - 1
  const nz = zs.length - 1
  const filled: boolean[][] = []
  for (let i = 0; i < nx; i++) {
    filled.push([])
    const cx = (xs[i]! + xs[i + 1]!) / 2
    for (let j = 0; j < nz; j++) {
      const cz = (zs[j]! + zs[j + 1]!) / 2
      filled[i]!.push(placements.some(p => cx > p.x && cx < p.x + p.width && cz > p.z && cz < p.z + p.length))
    }
  }
  const cellArea = (i: number, j: number) => (xs[i + 1]! - xs[i]!) * (zs[j + 1]! - zs[j]!)

  // Пустота, достижимая от края габарита.
  const outer = filled.map(col => col.map(() => false))
  const stack: [number, number][] = []
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      if (!filled[i]![j] && (i === 0 || j === 0 || i === nx - 1 || j === nz - 1)) {
        outer[i]![j] = true
        stack.push([i, j])
      }
    }
  }
  while (stack.length > 0) {
    const [i, j] = stack.pop()!
    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]] as const) {
      if (a < 0 || b < 0 || a >= nx || b >= nz || filled[a]![b] || outer[a]![b]) continue
      outer[a]![b] = true
      stack.push([a, b])
    }
  }

  // Щели: максимальная пустая серия по строке/столбцу, с комнатами с обеих
  // сторон и короче LAYOUT_CHANNEL_MAX.
  const channel = filled.map(col => col.map(() => false))
  const markRuns = (count: number, other: number, isFilled: (k: number, m: number) => boolean, size: (from: number, to: number) => number, mark: (k: number, m: number) => void) => {
    for (let m = 0; m < other; m++) {
      let k = 0
      while (k < count) {
        if (isFilled(k, m)) {
          k++
          continue
        }
        const start = k
        while (k < count && !isFilled(k, m)) k++
        const boundedByRooms = start > 0 && k < count
        if (boundedByRooms && size(start, k) < LAYOUT_CHANNEL_MAX - 1e-6) {
          for (let t = start; t < k; t++) mark(t, m)
        }
      }
    }
  }
  markRuns(nx, nz, (i, j) => filled[i]![j]!, (a, b) => xs[b]! - xs[a]!, (i, j) => { channel[i]![j] = true })
  markRuns(nz, nx, (j, i) => filled[i]![j]!, (a, b) => zs[b]! - zs[a]!, (j, i) => { channel[i]![j] = true })

  let outlineLength = 0
  const isRoom = (i: number, j: number) => i >= 0 && j >= 0 && i < nx && j < nz && filled[i]![j]!
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      if (!filled[i]![j]) continue
      const w = xs[i + 1]! - xs[i]!
      const h = zs[j + 1]! - zs[j]!
      if (!isRoom(i - 1, j)) outlineLength += h
      if (!isRoom(i + 1, j)) outlineLength += h
      if (!isRoom(i, j - 1)) outlineLength += w
      if (!isRoom(i, j + 1)) outlineLength += w
    }
  }

  let emptyArea = 0
  let enclosedArea = 0
  let channelArea = 0
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      if (filled[i]![j]) continue
      const a = cellArea(i, j)
      emptyArea += a
      if (!outer[i]![j]) enclosedArea += a
      if (channel[i]![j]) channelArea += a
    }
  }
  return { emptyArea: round2(emptyArea), enclosedArea: round2(enclosedArea), channelArea: round2(channelArea), outlineLength: round2(outlineLength) }
}

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

// Имя комнаты, добавляемой в уже существующий план: "Спальня", а если такая
// (или пронумерованная "Спальня N") уже есть — первый свободный номер ≥ 2.
export function nextRoomName(existing: readonly string[], label: string): string {
  const names = new Set(existing.map(n => n.trim()))
  const numbered = [...names].some(n => n.startsWith(`${label} `) && /^\d+$/.test(n.slice(label.length + 1)))
  if (!names.has(label) && !numbered) return label
  for (let k = 2; ; k++) {
    if (!names.has(`${label} ${k}`)) return `${label} ${k}`
  }
}
