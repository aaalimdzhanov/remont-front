// Конфиг vue-i18n, который @nuxtjs/i18n подхватывает сам из <root>/i18n/
// (restructureDir по умолчанию). Здесь только правило склонения для
// русского — см. app/utils/i18nPlural.ts.
import { russianPluralRule } from '../app/utils/i18nPlural'

export default defineI18nConfig(() => ({
  pluralRules: { ru: russianPluralRule },
}))
