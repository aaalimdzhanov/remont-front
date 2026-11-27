// Реквизиты владельца сервиса для текстовых страниц (соглашение, политика,
// «Помощь», «Контакты»). Берутся из runtimeConfig.public (см.
// nuxt.config.ts) — меняются переменными окружения при выкатке, без правки
// текстов. Пустое значение показывается заметной заглушкой «[…]», чтобы
// незаполненные реквизиты было видно сразу.
import type { InfoDoc } from '~/content/types'
import { SITE_DOMAIN, fillSiteInfo } from '~/utils/siteInfo'

export function useSiteInfo() {
  const config = useRuntimeConfig()
  const { t } = useI18n()

  const values = computed(() => ({
    operator: config.public.operatorName || t('siteInfo.placeholderOperator'),
    details: config.public.operatorDetails || t('siteInfo.placeholderDetails'),
    email: config.public.supportEmail || t('siteInfo.placeholderEmail'),
    site: SITE_DOMAIN,
  }))

  const supportEmail = computed(() => config.public.supportEmail || null)

  function fill(doc: InfoDoc): InfoDoc {
    return fillSiteInfo(doc, values.value)
  }

  return { values, supportEmail, fill }
}
