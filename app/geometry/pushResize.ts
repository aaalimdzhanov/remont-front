// Geometry Engine: изменение размера комнаты "со сдвигом соседей" — для
// панели "Комнаты" (BuilderRoomList.vue). Человек меняет "Кухня 3 × 4" на
// "3 × 5" и ждёт, что план подстроится, а не что кухня наедет на соседнюю
// комнату (обычный resizeRoom растит прямоугольник вправо/вниз как есть).
//
// Правило: комната растёт (или сжимается) от своего левого верхнего угла;
// все комнаты, целиком лежащие правее старой правой грани, сдвигаются на ту
// же разницу по X, а лежащие целиком ниже старой нижней грани — по Z. Так
// соседи в ряду остаются вплотную (общая стена), а дальние ряды едут целиком.
// Сдвиг по оси применяется, только если не создаёт новых пересечений (при
// сжатии сдвиг влево может наехать на комнату, выступающую из соседнего
// ряда) — иначе по этой оси остаётся зазор, это безопаснее наезда.
import { isRectanglesIntersecting, type RectBounds } from '~/geometry/validation'

const EPS = 1e-6

export interface PushRect extends RectBounds {
  id: string
}

function round1(value: number): number {
  return Math.round(value * 10) / 10
}

function countIntersections(rects: readonly PushRect[]): number {
  let n = 0
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      if (isRectanglesIntersecting(rects[i]!, rects[j]!)) n++
    }
  }
  return n
}

// Сдвигает по одной оси все комнаты (кроме target), чья ближняя грань не
// раньше edge. Возвращает null, если результат пересекается больше исходного.
function shiftAxis(rects: readonly PushRect[], targetId: string, axis: 'x' | 'z', edge: number, delta: number): PushRect[] | null {
  if (Math.abs(delta) < EPS) return [...rects]
  const before = countIntersections(rects)
  const shifted = rects.map((r) => {
    if (r.id === targetId || r[axis] < edge - EPS) return r
    return { ...r, [axis]: round1(r[axis] + delta) }
  })
  if (shifted.some(r => r.x < -EPS || r.z < -EPS)) return null
  return countIntersections(shifted) > before ? null : shifted
}

export function pushResize(rects: readonly PushRect[], targetId: string, width: number, length: number): PushRect[] {
  const target = rects.find(r => r.id === targetId)
  if (!target) return [...rects]
  const dx = round1(width - target.width)
  const dz = round1(length - target.length)
  const oldRight = target.x + target.width
  const oldBottom = target.z + target.length

  // Сравнение "не хуже" — относительно состояния уже ПОСЛЕ ресайза: при росте
  // ресайз сам создаёт наезд на соседа, и сдвиг принимается, потому что его
  // убирает; при сжатии наездов нет, и сдвиг, который бы его создал, отвергается.
  const resized = rects.map(r => (r.id === targetId ? { ...r, width, length } : r))
  const afterX = shiftAxis(resized, targetId, 'x', oldRight, dx) ?? resized
  return shiftAxis(afterX, targetId, 'z', oldBottom, dz) ?? afterX
}

// Свободное место вокруг плана на холсте (м): чтобы комнаты можно было
// переставлять, а не упираться в край, равный габариту комнат.
export const PLAN_FREE_MARGIN = 3

// Габарит здания (холста) после правки: только растёт (не "съедает" запас,
// который человек сам задал размерами здания при ручном рисовании). margin —
// сколько свободного места оставить справа/снизу от комнат.
export function grownBuildingSize(rects: readonly RectBounds[], current: { width: number, length: number }, margin = 0): { width: number, length: number } {
  let width = current.width
  let length = current.length
  for (const r of rects) {
    width = Math.max(width, round1(r.x + r.width + margin))
    length = Math.max(length, round1(r.z + r.length + margin))
  }
  return { width, length }
}

// Место для новой комнаты из списка: справа от всего плана, у верхнего края —
// гарантированно без пересечений; дальше человек передвинет её сам.
export function appendPosition(rects: readonly RectBounds[]): { x: number, z: number } {
  if (rects.length === 0) return { x: 0, z: 0 }
  // По верхнему краю плана, а не холста: вокруг плана есть свободное поле.
  return { x: round1(Math.max(...rects.map(r => r.x + r.width))), z: round1(Math.min(...rects.map(r => r.z))) }
}
