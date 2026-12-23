// Чисто presentational-маскировка телефона для UI (пример из макета:
// "+998 ** *** ** 42") — не претендует на строгий формат для любой страны,
// только скрывает середину номера. Backend остаётся единственным
// authoritative-валидатором формата (E.164) — здесь никакой валидации нет.
export function maskPhone(phone: string): string {
  if (!phone || phone.length < 8) return phone
  const prefix = phone.slice(0, 4)
  const last2 = phone.slice(-2)
  return `${prefix} ** *** ** ${last2}`
}

// Поле телефона начинается с "+998". Автозаполнение iOS («ваш номер») и
// вставка из буфера дописывают номер целиком, с кодом страны, получается
// "+998+998 90 999 60 19". Схлопываем повторный код: 15 цифр, начиная с
// 998998, — это всегда дубль (у узбекского номера ровно 12 цифр).
export function fixDuplicatedCountryCode(raw: string): string {
  const digits = raw.replace(/\D/g, '')
  if (digits.length === 15 && digits.startsWith('998998')) {
    return `+${digits.slice(3)}`
  }
  return raw
}

// Лёгкая нормализация перед отправкой: то же, что делает backend сам
// (NormalizePhone в user/phone.go), плюс схлопывание дубля кода страны.
// Формат E.164 проверяет только backend.
export function normalizePhone(raw: string): string {
  return fixDuplicatedCountryCode(raw).trim().replace(/[\s\-().]/g, '')
}
