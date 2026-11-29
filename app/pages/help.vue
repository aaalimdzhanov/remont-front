<script setup lang="ts">
// Текст — content/info.ts, реквизиты подставляет useSiteInfo().
import { HELP } from '~/content/info'

definePageMeta({ layout: 'app', publicPage: true })

const { locale, t } = useI18n()
const { fill } = useSiteInfo()
const doc = computed(() => fill(HELP[locale.value === 'uz' ? 'uz' : 'ru']))

usePageSeo({ title: () => doc.value.title, description: () => t('seo.helpDescription') })
</script>

<template>
  <InfoDocument :doc="doc" />
</template>
