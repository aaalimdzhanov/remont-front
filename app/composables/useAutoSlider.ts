// Механика слайдера: активный слайд, автопрокрутка, свайп. Вынесено из
// SFC ради тестов (компоненты в проекте не монтируются в vitest).
// - autoplay не запускается при prefers-reduced-motion;
// - ручной выбор слайда перезапускает таймер с нуля (выбранный слайд не
//   сменится тут же сам);
// - пауза, пока курсор или фокус внутри слайдера;
// - вертикальный скролл страницы не блокируется: preventDefault только
//   после того, как жест однозначно горизонтальный.
export const AUTO_SLIDER_INTERVAL_MS = 5000
const SWIPE_INTENT_PX = 10
const SWIPE_COMMIT_PX = 40

export function useAutoSlider(count: () => number, options: { intervalMs?: number } = {}) {
  const intervalMs = options.intervalMs ?? AUTO_SLIDER_INTERVAL_MS
  const active = ref(0)
  const reducedMotion = ref(false)
  const paused = ref(false)
  let timer: ReturnType<typeof setInterval> | null = null

  function step(delta: number) {
    const n = count()
    if (n <= 0) return
    active.value = (active.value + delta + n) % n
  }

  function stop() {
    if (timer !== null) {
      clearInterval(timer)
      timer = null
    }
  }

  function start() {
    stop()
    if (reducedMotion.value || paused.value || count() < 2) return
    timer = setInterval(() => step(1), intervalMs)
  }

  function goTo(index: number) {
    const n = count()
    if (n <= 0) return
    active.value = Math.min(Math.max(index, 0), n - 1)
    start()
  }

  function pause() {
    paused.value = true
    stop()
  }

  function resume() {
    paused.value = false
    start()
  }

  // Если набор слайдов сменился (гость вошёл → другой список), активный
  // индекс не должен указывать за пределы.
  function clamp() {
    const n = count()
    if (active.value >= n) active.value = 0
    start()
  }

  let startX = 0
  let startY = 0
  let horizontal = false

  function onTouchStart(event: TouchEvent) {
    const touch = event.touches[0]
    if (!touch) return
    startX = touch.clientX
    startY = touch.clientY
    horizontal = false
  }

  function onTouchMove(event: TouchEvent) {
    const touch = event.touches[0]
    if (!touch) return
    const dx = touch.clientX - startX
    const dy = touch.clientY - startY
    if (!horizontal && Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > SWIPE_INTENT_PX) horizontal = true
    if (horizontal) event.preventDefault()
  }

  function onTouchEnd(event: TouchEvent) {
    if (!horizontal) return
    const touch = event.changedTouches[0]
    if (!touch) return
    const dx = touch.clientX - startX
    if (Math.abs(dx) > SWIPE_COMMIT_PX) step(dx < 0 ? 1 : -1)
    start()
  }

  function setReducedMotion(value: boolean) {
    reducedMotion.value = value
    if (value) stop()
    else start()
  }

  return { active, reducedMotion, paused, goTo, step, start, stop, pause, resume, clamp, setReducedMotion, onTouchStart, onTouchMove, onTouchEnd }
}
