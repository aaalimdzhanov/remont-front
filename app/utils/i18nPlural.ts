// Правило выбора формы для русских плюральных строк вида
// "{count} комната | {count} комнаты | {count} комнат" (one | few | many).
// Встроенное правило vue-i18n для 3 форм — 0/1/2+ (английская логика), из-за
// него было "1 комнаты", "2 комнат", "21 комнат". Подключается в
// i18n/i18n.config.ts (pluralRules.ru). Для узбекского не нужно: там
// существительное после числа не меняется и плюральных строк нет.
export function russianPluralRule(choice: number, choicesLength: number): number {
  const n = Math.abs(choice)
  // Строка без трёх форм — ведём себя как встроенное правило vue-i18n.
  if (choicesLength !== 3) {
    if (choicesLength === 2) return n === 1 ? 0 : 1
    return 0
  }
  if (!Number.isInteger(n)) return 1
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return 0
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 1
  return 2
}
