<script setup lang="ts">
// Public Marketplace as the Landing Page v1: / → /marketplace безусловно
// (см. middleware/home.ts — редирект и его обоснование живут там, не
// здесь). С SSR редирект (301) отдаёт уже сервер — эта страница никогда
// реально не отрисовывается (см. `<div />` ниже).
definePageMeta({ middleware: 'home' })
</script>

<template>
  <div />
</template>
