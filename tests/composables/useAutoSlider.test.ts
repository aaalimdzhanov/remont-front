import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAutoSlider } from '~/composables/useAutoSlider'

const INTERVAL = 1000

function touch(x: number, y: number) {
  return { touches: [{ clientX: x, clientY: y }], changedTouches: [{ clientX: x, clientY: y }], preventDefault: vi.fn() } as unknown as TouchEvent & { preventDefault: ReturnType<typeof vi.fn> }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('useAutoSlider', () => {
  it('autoplays and wraps around', () => {
    const s = useAutoSlider(() => 3, { intervalMs: INTERVAL })
    s.start()
    vi.advanceTimersByTime(INTERVAL * 3)
    expect(s.active.value).toBe(0)
    vi.advanceTimersByTime(INTERVAL)
    expect(s.active.value).toBe(1)
    s.stop()
  })

  it('manual goTo restarts the timer so the chosen slide stays a full interval', () => {
    const s = useAutoSlider(() => 3, { intervalMs: INTERVAL })
    s.start()
    vi.advanceTimersByTime(INTERVAL - 100)
    s.goTo(2)
    vi.advanceTimersByTime(INTERVAL - 100)
    expect(s.active.value).toBe(2)
    vi.advanceTimersByTime(100)
    expect(s.active.value).toBe(0)
    s.stop()
  })

  it('no autoplay with reduced motion, while paused, or with a single slide', () => {
    const a = useAutoSlider(() => 3, { intervalMs: INTERVAL })
    a.setReducedMotion(true)
    a.start()
    vi.advanceTimersByTime(INTERVAL * 2)
    expect(a.active.value).toBe(0)

    const b = useAutoSlider(() => 3, { intervalMs: INTERVAL })
    b.start()
    b.pause()
    vi.advanceTimersByTime(INTERVAL * 2)
    expect(b.active.value).toBe(0)
    b.resume()
    vi.advanceTimersByTime(INTERVAL)
    expect(b.active.value).toBe(1)
    b.stop()

    const c = useAutoSlider(() => 1, { intervalMs: INTERVAL })
    c.start()
    vi.advanceTimersByTime(INTERVAL * 2)
    expect(c.active.value).toBe(0)
  })

  it('clamp() resets an out-of-range index when the slide set shrinks', () => {
    let n = 4
    const s = useAutoSlider(() => n, { intervalMs: INTERVAL })
    s.goTo(3)
    n = 2
    s.clamp()
    expect(s.active.value).toBe(0)
    s.stop()
  })

  it('horizontal swipe changes slide; vertical scroll is never blocked', () => {
    const s = useAutoSlider(() => 3, { intervalMs: INTERVAL })
    s.onTouchStart(touch(200, 100))
    const move = touch(120, 105)
    s.onTouchMove(move)
    s.onTouchEnd(touch(120, 105))
    expect(move.preventDefault).toHaveBeenCalled()
    expect(s.active.value).toBe(1)

    s.onTouchStart(touch(200, 100))
    const vertical = touch(195, 300)
    s.onTouchMove(vertical)
    s.onTouchEnd(touch(195, 300))
    expect(vertical.preventDefault).not.toHaveBeenCalled()
    expect(s.active.value).toBe(1)
    s.stop()
  })
})
