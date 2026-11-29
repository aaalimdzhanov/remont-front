<script setup lang="ts">
// Текст — content/legal.ts, реквизиты подставляет useSiteInfo().
import { LEGAL_UPDATED, PRIVACY } from '~/content/legal'

definePageMeta({ layout: 'app', publicPage: true })

const { locale, t } = useI18n()
const { fill } = useSiteInfo()
const doc = computed(() => fill(PRIVACY[locale.value === 'uz' ? 'uz' : 'ru']))

usePageSeo({ title: () => doc.value.title, description: () => t('seo.privacyDescription') })
</script>

<template>
  <InfoDocument :doc="doc" :updated="LEGAL_UPDATED" />
</template>
