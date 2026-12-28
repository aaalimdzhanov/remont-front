<script setup lang="ts">
// Небольшой summary над списком работ (Screen 6) — только количество работ +
// разбивка. Сознательно НЕ суммирует quantity разных unit'ов (38.4 м² + 4 шт
// бессмысленно, см. задание, секция PROJECT SUMMARY).
//
// Разбивка по unit (м²/м/шт отдельными суммами — не суммировать
// несовместимые units). Ручных статусов работ больше нет, поэтому и
// разбивки по статусу тоже.
import type { WorkUnit } from '~/api/types'

interface SummaryWork {
  quantity: number
  unit: WorkUnit
}

const props = defineProps<{ works: SummaryWork[] }>()

const { t } = useI18n()

const total = computed(() => props.works.length)

const UNIT_LABEL_KEY: Record<WorkUnit, string> = {
  m2: 'builder.workBuilder.summaryArea',
  m: 'builder.workBuilder.summaryLength',
  pcs: 'builder.workBuilder.summaryCount',
}

const unitTotals = computed(() => {
  const totals = new Map<WorkUnit, number>()
  for (const work of props.works) {
    totals.set(work.unit, (totals.get(work.unit) ?? 0) + work.quantity)
  }
  return Array.from(totals.entries()).map(([unit, quantity]) => ({
    unit,
    label: t(UNIT_LABEL_KEY[unit]),
    text: formatQuantity(quantity, unit, t),
  }))
})
</script>

<template>
  <div class="work-summary">
    <p class="text-h3 work-summary__title">
      {{ t('builder.workBuilder.summaryTitle') }}
    </p>
    <p class="text-secondary work-summary__count">
      {{ t('builder.workBuilder.worksCount', { count: total }, total) }}
    </p>

    <p class="text-caption text-muted work-summary__breakdown">
      <span v-for="row in unitTotals" :key="row.unit">{{ row.label }}: {{ row.text }}</span>
    </p>
  </div>
</template>

<style scoped>
.work-summary {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  margin-bottom: var(--space-5);
}

.work-summary__title {
  margin: 0;
}

.work-summary__count {
  margin: 0;
}

.work-summary__breakdown {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
}
</style>
