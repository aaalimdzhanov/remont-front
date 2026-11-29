// Запоминание выбранного языка. detectBrowserLanguage:false (см.
// nuxt.config.ts) отключает и auto-detect по браузеру, и встроенный
// cookie-механизм @nuxtjs/i18n — поэтому выбор (только явный клик по
// переключателю) хранит этот плагин.
//
// Источник — cookie, а не только localStorage: страницы с SSR сервер должен
// сразу отрисовать на языке пользователя, иначе браузер получил бы русский
// HTML и переключал бы его на узбекский при hydration (mismatch). Cookie
// читается и на сервере, и в браузере одинаково. localStorage — прежнее
// хранилище: оттуда язык один раз переносится в cookie для тех, кто выбрал
// его до появления cookie.
//
// useNuxtApp().$i18n, а не useI18n(): composable рассчитан на setup()
// компонента, вне его бросает "Must be called at the top of a setup
// function".
import { afterHydration } from '~/utils/afterHydration'

const LOCALE_COOKIE = 'ishonchliusta_locale'
const STORAGE_KEY = 'ishonchliusta:locale'

function isLocale(v: unknown): v is 'ru' | 'uz' {
  return v === 'ru' || v === 'uz'
}

export default defineNuxtPlugin({
  name: 'i18n-persist',
  async setup(nuxtApp) {
    const i18n = nuxtApp.$i18n
    const cookie = useCookie<string | null>(LOCALE_COOKIE, { maxAge: 60 * 60 * 24 * 365, sameSite: 'lax', path: '/' })

    if (isLocale(cookie.value) && cookie.value !== i18n.locale.value) {
      await i18n.setLocale(cookie.value)
    }

    if (import.meta.client) {
      // Перенос из localStorage — после hydration, чтобы не расходиться
      // с уже отрисованным сервером HTML (один раз; дальше работает cookie).
      if (!isLocale(cookie.value)) {
        let saved: string | null = null
        try {
          saved = localStorage.getItem(STORAGE_KEY)
        } catch {
          // storage заблокирован — просто язык по умолчанию
        }
        if (isLocale(saved)) {
          afterHydration(nuxtApp, () => {
            cookie.value = saved
            if (saved !== i18n.locale.value) void i18n.setLocale(saved)
          })
        }
      }

      watch(i18n.locale, (value) => {
        cookie.value = value
        try {
          localStorage.setItem(STORAGE_KEY, value)
        } catch {
          // см. выше
        }
      })
    }
  },
})
