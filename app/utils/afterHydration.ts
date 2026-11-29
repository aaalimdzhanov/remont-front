// Выполнить fn, когда страница, отрисованная сервером (SSR), полностью
// «ожила» в браузере. Всё, что меняет показываемое (вход пользователя,
// режим мастера, язык), должно меняться только после этого — иначе Vue
// находит расхождение с серверным HTML (hydration mismatch).
//
// 'app:suspense:resolve', а не 'app:mounted': у страницы с асинхронной
// загрузкой данных (профиль мастера) hydration заканчивается позже, чем
// монтирование приложения. Без SSR (страницы ssr:false) — сразу.
import type { NuxtApp } from '#app'

export function afterHydration(nuxtApp: NuxtApp, fn: () => void): void {
  if (import.meta.client && nuxtApp.isHydrating) {
    nuxtApp.hooks.hookOnce('app:suspense:resolve', fn)
  } else {
    fn()
  }
}
