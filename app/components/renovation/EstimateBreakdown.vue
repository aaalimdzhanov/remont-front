<script setup lang="ts">
// "Из чего складывается цена": группы анкеты (стены, пол…) с работами и
// общий список материалов — объём × цена за единицу = сумма (точно, до
// вилки и округления, см. result.breakdown). Цену за единицу можно
// заменить своей: она уходит в запрос как price_overrides, смету
// пересчитывает backend, а цена сохраняется в браузере
// (usePriceOverrides) и действует во всех сметах.
import type { RenovationBreakdown, RenovationWorkType } from '~/api/types'
import { appliedOverridesCount, breakdownGroups, formatQuantity, formatSum } from '~/utils/priceOverrides'

const props = defineProps<{
  breakdown: RenovationBreakdown
  loading?: boolean
  // 'area' — объёмы прикинуты по площади, это стоит сказать.
  basisSource?: 'area' | 'plan' | null
}>()

const emit = defineEmits<{ toggle: [open: boolean] }>()

const { t, te, locale } = useI18n()
const { count, setPrice, resetAll } = usePriceOverrides()

const groups = computed(() => breakdownGroups(props.breakdown))
const applied = computed(() => appliedOverridesCount(props.breakdown))

const WORK_LABELS: Record<RenovationWorkType, string> = {
  walls: 'renovationEstimate.workWalls',
  floor: 'renovationEstimate.workFloor',
  ceiling: 'renovationEstimate.workCeiling',
  electricity: 'renovationEstimate.workElectricity',
  plumbing: 'renovationEstimate.workPlumbing',
  doors: 'renovationEstimate.workDoors',
  other: 'renovationEstimate.workOther',
}

function unitLabel(unit: string): string {
  const key = `admin.materialUnits.${unit}`
  return te(key) ? t(key) : unit
}

const sum = (v: number) => formatSum(v, locale.value)
const qty = (v: number) => formatQuantity(v, locale.value)
const currency = computed(() => t('common.currency'))
</script>

<template>
  <details class="breakdown" :class="{ 'breakdown--stale': loading }" @toggle="emit('toggle', ($event.target as HTMLDetailsElement).open)">
    <summary class="breakdown__summary">
      <span class="breakdown__summary-title">
        <UiIcon name="list" :size="16" />
        {{ t('estimateBreakdown.title') }}
      </span>
      <span v-if="applied > 0" class="breakdown__badge">{{ t('estimateBreakdown.yourPricesBadge', { count: applied }) }}</span>
    </summary>

    <div class="breakdown__body">
      <!-- Сводка вызывающего (калькулятор кладёт сюда цену за м² и
           "Работы / Материалы"). -->
      <slot name="summary" />
      <p class="breakdown__lead text-small text-secondary">
        {{ t('estimateBreakdown.lead', { total: sum(breakdown.total), currency }) }}
        <template v-if="basisSource === 'area'">
          {{ t('estimateBreakdown.areaNote') }}
        </template>
      </p>

      <details v-for="g in groups" :key="g.surveyWork" class="breakdown__group">
        <summary class="breakdown__group-head">
          <span>{{ t(WORK_LABELS[g.surveyWork]) }}</span>
          <span class="breakdown__money">{{ sum(g.total) }}</span>
        </summary>
        <ul class="breakdown__lines">
          <li v-for="line in g.labor" :key="line.workTypeId" class="breakdown__line">
            <div class="breakdown__line-head">
              <span class="breakdown__name">{{ line.name }}</span>
              <span class="breakdown__money">{{ sum(line.total) }}</span>
            </div>
            <div class="breakdown__calc">
              <span>{{ qty(line.quantity) }} {{ unitLabel(line.unit) }} ×</span>
              <RenovationPriceInput
                :value="line.unitPrice"
                :overridden="line.priceOverridden"
                :label="t('estimateBreakdown.priceFor', { name: line.name, unit: unitLabel(line.unit) })"
                @commit="price => setPrice('labor', line.workTypeId, price, line.catalogUnitPrice)"
              />
              <span v-if="!line.priceOverridden && line.multiplier !== 1" class="breakdown__muted" :title="t('estimateBreakdown.multiplierHint')">
                × {{ qty(line.multiplier) }}
              </span>
            </div>
            <div v-if="line.priceOverridden" class="breakdown__ours">
              {{ t('estimateBreakdown.ourPrice', { price: sum(line.catalogUnitPrice) }) }}
              <button type="button" class="breakdown__reset" @click="setPrice('labor', line.workTypeId, null, line.catalogUnitPrice)">
                {{ t('estimateBreakdown.restore') }}
              </button>
            </div>
          </li>
        </ul>
        <p v-if="g.materialsTotal > 0" class="breakdown__group-note text-caption text-muted">
          {{ t('estimateBreakdown.groupMaterials', { sum: sum(g.materialsTotal), currency }) }}
        </p>
      </details>

      <details v-if="breakdown.materials.length" class="breakdown__group">
        <summary class="breakdown__group-head">
          <span>{{ t('renovationEstimate.materialsLabel') }}</span>
          <span class="breakdown__money">{{ sum(breakdown.materialsTotal) }}</span>
        </summary>
        <ul class="breakdown__lines">
          <li v-for="m in breakdown.materials" :key="m.materialId" class="breakdown__line">
            <div class="breakdown__line-head">
              <span class="breakdown__name">
                {{ m.name }}
                <small class="breakdown__muted">{{ m.surveyWorks.map(s => t(WORK_LABELS[s])).join(', ') }}</small>
              </span>
              <span class="breakdown__money">{{ sum(m.total) }}</span>
            </div>
            <div class="breakdown__calc">
              <span>{{ qty(m.quantity) }} {{ unitLabel(m.unit) }} ×</span>
              <RenovationPriceInput
                :value="m.unitPrice"
                :overridden="m.priceOverridden"
                :label="t('estimateBreakdown.priceFor', { name: m.name, unit: unitLabel(m.unit) })"
                @commit="price => setPrice('materials', m.materialId, price, m.catalogUnitPrice)"
              />
            </div>
            <div v-if="m.priceOverridden" class="breakdown__ours">
              {{ t('estimateBreakdown.ourPrice', { price: sum(m.catalogUnitPrice) }) }}
              <button type="button" class="breakdown__reset" @click="setPrice('materials', m.materialId, null, m.catalogUnitPrice)">
                {{ t('estimateBreakdown.restore') }}
              </button>
            </div>
          </li>
        </ul>
      </details>

      <div class="breakdown__footer">
        <p class="text-caption text-muted">
          {{ t('estimateBreakdown.editHint') }}
        </p>
        <button v-if="count > 0" type="button" class="btn btn-ghost btn-sm" @click="resetAll">
          <UiIcon name="undo" :size="14" />
          {{ t('estimateBreakdown.resetAll', { count }) }}
        </button>
      </div>
    </div>
  </details>
</template>

<style scoped>
.breakdown {
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
  background: var(--color-surface);
  transition: opacity var(--transition-fast);
}

.breakdown--stale {
  opacity: 0.7;
}

.breakdown__summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-4);
  cursor: pointer;
  font-weight: 600;
  font-size: var(--font-small-size);
  list-style: none;
}

.breakdown__summary::-webkit-details-marker {
  display: none;
}

.breakdown__summary::after {
  content: '▾';
  color: var(--color-text-muted);
  transition: transform var(--transition-fast);
}

.breakdown[open] > .breakdown__summary::after {
  transform: rotate(180deg);
}

.breakdown__summary-title {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  flex: 1;
}

.breakdown__badge {
  padding: 1px var(--space-2);
  border-radius: 999px;
  background: var(--color-primary-subtle);
  color: var(--color-primary-hover);
  font-size: var(--font-caption-size, 12px);
  font-weight: 600;
  white-space: nowrap;
}

.breakdown__body {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: 0 var(--space-4) var(--space-4);
}

.breakdown__lead {
  margin: 0 0 var(--space-1);
}

.breakdown__group {
  border-top: 1px solid var(--color-border);
}

.breakdown__group-head {
  display: flex;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-2) 0;
  cursor: pointer;
  font-size: var(--font-small-size);
  font-weight: 600;
  list-style: none;
}

.breakdown__group-head::-webkit-details-marker {
  display: none;
}

.breakdown__group-head > span:first-child::before {
  content: '▸';
  display: inline-block;
  width: 1em;
  color: var(--color-text-muted);
  transition: transform var(--transition-fast);
}

.breakdown__group[open] > .breakdown__group-head > span:first-child::before {
  transform: rotate(90deg);
}

.breakdown__lines {
  margin: 0;
  padding: 0 0 var(--space-2) 1em;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.breakdown__line {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: var(--font-small-size);
}

.breakdown__line-head {
  display: flex;
  justify-content: space-between;
  gap: var(--space-3);
}

.breakdown__name {
  min-width: 0;
  overflow-wrap: anywhere;
}

.breakdown__name small {
  display: block;
}

.breakdown__money {
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  font-weight: 500;
}

.breakdown__calc {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-1) var(--space-2);
  color: var(--color-text-secondary);
}

.breakdown__muted {
  color: var(--color-text-muted);
  font-size: var(--font-caption-size, 12px);
}

.breakdown__ours {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  color: var(--color-text-muted);
  font-size: var(--font-caption-size, 12px);
}

.breakdown__reset {
  padding: 0;
  border: none;
  background: none;
  font: inherit;
  color: var(--color-primary-hover);
  text-decoration: underline;
  cursor: pointer;
}

.breakdown__group-note {
  margin: 0 0 var(--space-2) 1em;
}

.breakdown__footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  padding-top: var(--space-2);
  border-top: 1px solid var(--color-border);
}

.breakdown__footer p {
  margin: 0;
  flex: 1 1 200px;
}
</style>
