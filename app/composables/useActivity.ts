// Счётчики «что нового» для значков в навигации (api/activity.ts). Одно
// общее состояние на приложение: опрос запускает AppModeNav, страницы
// «Мои заказы», заявки и «Мои работы» после просмотра вызывают refresh().
//
// Опрос раз в минуту, только пока вкладка видна, плюс сразу при
// возвращении во вкладку. Ошибки молча игнорируем — значок просто не
// обновится, ради него не стоит показывать ошибку.
import type { ActivitySummary } from '~/api/activity'
import { getActivity } from '~/api/activity'

const POLL_MS = 60_000

let timer: ReturnType<typeof setInterval> | null = null
let users = 0
let inFlight: Promise<void> | null = null

function onVisibility() {
  if (document.visibilityState === 'visible') void useActivity().refresh()
}

export function useActivity() {
  const summary = useState<ActivitySummary>('activity-summary', () => ({ newOffers: 0, acceptedOffers: 0 }))

  async function refresh(): Promise<void> {
    if (inFlight) return inFlight
    inFlight = getActivity()
      .then((s) => { summary.value = s })
      .catch(() => {})
      .finally(() => { inFlight = null })
    return inFlight
  }

  // Несколько компонентов могут подписаться одновременно — таймер один.
  function startPolling() {
    users++
    if (timer) return
    void refresh()
    timer = setInterval(() => {
      if (document.visibilityState === 'visible') void refresh()
    }, POLL_MS)
    document.addEventListener('visibilitychange', onVisibility)
  }

  function stopPolling() {
    users = Math.max(0, users - 1)
    if (users > 0 || !timer) return
    clearInterval(timer)
    timer = null
    document.removeEventListener('visibilitychange', onVisibility)
  }

  function reset() {
    summary.value = { newOffers: 0, acceptedOffers: 0 }
  }

  return { summary, refresh, startPolling, stopPolling, reset }
}
