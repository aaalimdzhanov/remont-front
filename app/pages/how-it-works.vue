<script setup lang="ts">
// Текст — content/info.ts, реквизиты подставляет useSiteInfo().
import { HOW_IT_WORKS } from '~/content/info'

definePageMeta({ layout: 'app' })

const { locale } = useI18n()
const { fill } = useSiteInfo()
const doc = computed(() => fill(HOW_IT_WORKS[locale.value === 'uz' ? 'uz' : 'ru']))
</script>

<template>
  <InfoDocument :doc="doc" numbered />
</template>
