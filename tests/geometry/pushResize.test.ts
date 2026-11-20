import { describe, expect, it } from 'vitest'
import { appendPosition, grownBuildingSize, pushResize, type PushRect } from '~/geometry/pushResize'
import { isRectanglesIntersecting } from '~/geometry/validation'

function overlaps(rects: readonly PushRect[]): number {
  let n = 0
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) if (isRectanglesIntersecting(rects[i]!, rects[j]!)) n++
  }
  return n
}
const byId = (rects: readonly PushRect[], id: string) => rects.find(r => r.id === id)!

// a | b       (ряд 1)
// c           (ряд 2, под a)
const plan: PushRect[] = [
  { id: 'a', x: 0, z: 0, width: 3, length: 4 },
  { id: 'b', x: 3, z: 0, width: 3, length: 4 },
  { id: 'c', x: 0, z: 4, width: 6, length: 3 },
]

describe('pushResize', () => {
  it('growing width pushes the right neighbour, it stays wall-to-wall', () => {
    const next = pushResize(plan, 'a', 4, 4)
    expect(byId(next, 'a')).toMatchObject({ x: 0, width: 4 })
    expect(byId(next, 'b')).toMatchObject({ x: 4, z: 0 })
    expect(overlaps(next)).toBe(0)
  })

  it('growing length pushes the row below down', () => {
    const next = pushResize(plan, 'a', 3, 5)
    expect(byId(next, 'c')).toMatchObject({ x: 0, z: 5 })
    expect(byId(next, 'b')).toMatchObject({ z: 0 })
    expect(overlaps(next)).toBe(0)
  })

  it('shrinking width pulls the neighbour back when nothing blocks it', () => {
    const next = pushResize([plan[0]!, plan[1]!], 'a', 2, 4)
    expect(byId(next, 'b')).toMatchObject({ x: 2 })
  })

  it('shrinking never creates a new overlap (leaves a gap instead)', () => {
    // b стоит справа от a, а под a — широкая d, выступающая под b по X.
    // Сжать a по длине: c (ниже a) нельзя подтянуть вверх, если она
    // наедет на b. Здесь c уходит под всю ширину, b над ней — подтянуть c
    // вверх значит наехать на b.
    const next = pushResize(plan, 'a', 3, 3)
    expect(overlaps(next)).toBe(0)
    expect(byId(next, 'c')).toMatchObject({ z: 4 })
  })

  it('unknown id or same size → unchanged copy', () => {
    expect(pushResize(plan, 'zzz', 1, 1)).toEqual(plan)
    expect(pushResize(plan, 'a', 3, 4)).toEqual(plan)
  })

  it('does not mutate the input', () => {
    const copy = structuredClone(plan)
    pushResize(plan, 'a', 5, 6)
    expect(plan).toEqual(copy)
  })

  it('growing both sides at once keeps the plan overlap-free', () => {
    const next = pushResize(plan, 'a', 4.5, 5.5)
    expect(overlaps(next)).toBe(0)
  })
})

describe('grownBuildingSize', () => {
  it('only grows, never shrinks', () => {
    expect(grownBuildingSize([{ x: 0, z: 0, width: 7, length: 3 }], { width: 6, length: 10 })).toEqual({ width: 7, length: 10 })
    expect(grownBuildingSize([{ x: 0, z: 0, width: 2, length: 2 }], { width: 6, length: 10 })).toEqual({ width: 6, length: 10 })
    // С полем: справа/снизу от комнат остаётся margin.
    expect(grownBuildingSize([{ x: 3, z: 3, width: 7, length: 3 }], { width: 6, length: 6 }, 3)).toEqual({ width: 13, length: 9 })
  })
})

describe('appendPosition', () => {
  it('right of everything, at the top edge', () => {
    expect(appendPosition([])).toEqual({ x: 0, z: 0 })
    expect(appendPosition(plan)).toEqual({ x: 6, z: 0 })
  })
})
