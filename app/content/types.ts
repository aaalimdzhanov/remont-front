// Текстовая страница (соглашение, политика, «Как это работает», «Помощь»):
// заголовок, вступление и разделы с абзацами и/или списком. В текстах
// бывают метки {operator}, {details}, {email}, {site} — их подставляет
// composables/useSiteInfo.ts.
export interface InfoSection {
  heading: string
  paragraphs?: string[]
  items?: string[]
}

export interface InfoDoc {
  title: string
  intro?: string
  sections: InfoSection[]
}
