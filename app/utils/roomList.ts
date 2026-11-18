// Ввод комнат списком ("Кухня 3 × 4") вместо рисования — первый экран
// конструктора. План строится из списка сам: комнаты раскладываются
// прямоугольниками рядами, соседние делят стену (стены — производная от
// комнат, см. generateWallsFromRooms). После этого план — обычный Building
// JSON: его можно двигать, дорисовывать, ставить двери и окна.
//
// Чистые функции (без useI18n/useState): тестируются в vitest node.
import type { RoomType } from '~/types/building'
import { MIN_ROOM_SIZE } from '~/geometry/snapping'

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

export function layoutRoomList(entries: readonly { width: number, length: number }[]): RoomListLayout {
  if (entries.length === 0) return { width: 0, length: 0, placements: [] }
  const rooms = entries.map((e, index) => ({ index, width: round1(e.width), length: round1(e.length) }))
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
  const asEntered = bestPacking(rooms, from, to, false)
  const rotated = bestPacking(rooms, from, to, true)
  return rotated.score < asEntered.score * 0.8 ? rotated.layout : asEntered.layout
}

function bestPacking(rooms: readonly { index: number, width: number, length: number }[], from: number, to: number, allowRotate: boolean) {
  let best: { layout: RoomListLayout, score: number } | null = null
  for (let w = from; w <= to + 1e-6; w += 0.25) {
    const layout = packSkyline(rooms, round1(w), allowRotate)
    if (!layout) continue
    const ratio = Math.max(layout.width, layout.length) / Math.min(layout.width, layout.length)
    // Меньше габарит — меньше дыр; вытянутые "кишки" штрафуются.
    const score = layout.width * layout.length * (1 + 0.15 * Math.max(0, ratio - 1.5))
    if (!best || score < best.score - 1e-6) best = { layout, score }
  }
  // Без поворота комната шире любой пробной коробки могла не влезть ни разу —
  // тогда эта раскладка "бесконечно плохая", выберется повёрнутая.
  return best ?? { layout: { width: 0, length: 0, placements: [] }, score: Infinity }
}

function packSkyline(rooms: readonly { index: number, width: number, length: number }[], boxWidth: number, allowRotate: boolean): RoomListLayout | null {
  const order = [...rooms].sort((a, b) => b.width * b.length - a.width * a.length || a.index - b.index)
  let sky: SkySegment[] = [{ x: 0, width: boxWidth, top: 0 }]
  const placements: RoomPlacement[] = []

  for (const room of order) {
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
        const top = round1(z + l)
        const bestTop = best ? round1(best.z + best.length) : Infinity
        if (top < bestTop - 1e-6 || (best && Math.abs(top - bestTop) < 1e-6 && x < best.x - 1e-6)) {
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
