// Чистые функции для счётчиков «что нового» (см. composables/useActivity.ts).

// Число на значке: больше 9 показываем «9+», чтобы кружок не расползался.
export function badgeLabel(count: number): string | null {
  if (count <= 0) return null
  return count > 9 ? '9+' : String(count)
}

// Заголовок вкладки браузера: «(2) Мои заказы — ishonchliusta».
export function titleWithCount(title: string, count: number): string {
  return count > 0 ? `(${count > 99 ? '99+' : count}) ${title}` : title
}
