<script setup lang="ts">
// Текст — content/info.ts, реквизиты подставляет useSiteInfo().
import { HELP } from '~/content/info'

definePageMeta({ layout: 'app' })

const { locale } = useI18n()
const { fill } = useSiteInfo()
const doc = computed(() => fill(HELP[locale.value === 'uz' ? 'uz' : 'ru']))
</script>

<template>
  <InfoDocument :doc="doc" />
</template>
