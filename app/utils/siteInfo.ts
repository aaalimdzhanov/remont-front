// Подстановка меток {operator}, {details}, {email}, {site} в текстовые
// страницы (content/*.ts). Неизвестная метка остаётся как есть — так
// опечатка в тексте видна, а не превращается в пустоту.
import type { InfoDoc } from '~/content/types'

// Адрес сайта в юридических текстах ({site}). Постоянный, а не
// window.location: соглашение должно называть сайт одинаково на любом
// окружении (локально, по IP сервера, на www-адресе).
export const SITE_DOMAIN = 'ishonchliusta.uz'

export function fillText(text: string, values: Readonly<Record<string, string>>): string {
  return text.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match)
}

export function fillSiteInfo(doc: InfoDoc, values: Readonly<Record<string, string>>): InfoDoc {
  const f = (s: string) => fillText(s, values)
  return {
    title: f(doc.title),
    intro: doc.intro ? f(doc.intro) : undefined,
    sections: doc.sections.map(s => ({
      heading: f(s.heading),
      paragraphs: s.paragraphs?.map(f),
      items: s.items?.map(f),
    })),
  }
}
