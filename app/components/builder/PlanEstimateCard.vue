<script setup lang="ts">
// Карточка "Смета по плану": цена по замерам плана (стены, пол, проёмы —
// result.basis; общий usePlanEstimate из Builder.vue через inject), вид
// ремонта/отделка и
// прежние метры плана (CalculationsSummary). На desktop стоит в сайдбаре;
// на <1100px — bottom sheet, открывается кнопкой "Подробнее" из строки
// итогов под планом (BuilderPlanEstimateBar), классы задаёт Builder.vue.
import type { RenovationFinishLevel, RenovationPropertyType } from '~/api/types'
import { PLAN_ESTIMATE_KEY } from '~/composables/usePlanEstimate'
import { QUICK_REPAIR_TYPES, type QuickRepairType } from '~/utils/quickEstimate'
import { planEstimateBasisText } from '~/utils/planEstimate'
import { formatRenovationMillions } from '~/utils/renovationEstimate'

const estimate = inject(PLAN_ESTIMATE_KEY)!
const { propertyType, repairType, finishLevel, result, loading, error, planArea, areaOutOfRange, isCustomized } = estimate
const { t, locale } = useI18n()

const PROPERTY_TYPES: { value: RenovationPropertyType, labelKey: string }[] = [
  { value: 'apartment', labelKey: 'renovationEstimate.propertyTypeApartment' },
  { value: 'house', labelKey: 'renovationEstimate.propertyTypeHouse' },
]
const REPAIR_LABELS: Record<QuickRepairType, string> = {
  cosmetic: 'quickEstimate.repairCosmetic',
  major: 'quickEstimate.repairMajor',
  newbuild: 'quickEstimate.repairNewbuild',
}
const REPAIR_HINTS: Record<QuickRepairType, string> = {
  cosmetic: 'quickEstimate.repairCosmeticHint',
  major: 'quickEstimate.repairMajorHint',
  newbuild: 'quickEstimate.repairNewbuildHint',
}
const FINISH_LEVELS: { value: RenovationFinishLevel, labelKey: string }[] = [
  { value: 'economy', labelKey: 'renovationEstimate.finishLevelEconomy' },
  { value: 'standard', labelKey: 'renovationEstimate.finishLevelStandard' },
  { value: 'premium', labelKey: 'renovationEstimate.finishLevelPremium' },
]

function range(min: number, max: number): string {
  return t('renovationEstimate.resultRange', {
    min: formatRenovationMillions(min, locale.value),
    max: formatRenovationMillions(max, locale.value),
    currency: t('common.currency'),
  })
}

const basisText = computed(() => planEstimateBasisText(result.value?.basis ?? null, planArea.value ?? 0))
</script>

<template>
  <section class="plan-estimate" :aria-label="t('builder.planEstimate.title')">
    <h3 class="plan-estimate__title">
      {{ t('builder.planEstimate.title') }}
    </h3>

    <div class="plan-estimate__result" aria-live="polite" :aria-busy="loading">
      <template v-if="result && planArea !== null">
        <p class="plan-estimate__price" :class="{ 'plan-estimate__price--stale': loading }">
          ≈ {{ range(result.minAmount, result.maxAmount) }}
        </p>
        <dl class="plan-estimate__breakdown">
          <div>
            <dt>{{ t('renovationEstimate.laborLabel') }}</dt>
            <dd>{{ range(result.labor.minAmount, result.labor.maxAmount) }}</dd>
          </div>
          <div>
            <dt>{{ t('renovationEstimate.materialsLabel') }}</dt>
            <dd>{{ range(result.materials.minAmount, result.materials.maxAmount) }}</dd>
          </div>
        </dl>
        <p class="text-small plan-estimate__basis">
          {{ t(basisText.key, basisText.params) }}
          <template v-if="basisText.estimatedKey">
            {{ t(basisText.estimatedKey) }}
          </template>
          {{ t('builder.planEstimate.basisTariffs') }}
        </p>
      </template>
      <p v-else-if="areaOutOfRange" class="text-small plan-estimate__empty">
        {{ t('builder.planEstimate.areaOutOfRange') }}
      </p>
      <p v-else-if="planArea === null" class="text-small plan-estimate__empty">
        {{ t('builder.planEstimate.empty') }}
      </p>
      <p v-else-if="loading" class="plan-estimate__price plan-estimate__price--stale">
        {{ t('quickEstimate.calculating') }}
      </p>
      <p v-else-if="error" class="field__error">
        {{ error }}
      </p>
    </div>

    <!-- Вне aria-live: внутри поля для своих цен. -->
    <RenovationEstimateBreakdown
      v-if="result?.breakdown && planArea !== null"
      :breakdown="result.breakdown"
      :loading="loading"
      :basis-source="result.basis?.source ?? null"
    />

    <fieldset class="plan-estimate__group">
      <legend class="field__label">
        {{ t('quickEstimate.propertyTypeLabel') }}
      </legend>
      <div class="plan-estimate__segmented">
        <button
          v-for="opt in PROPERTY_TYPES"
          :key="opt.value"
          type="button"
          class="plan-estimate__segment"
          :class="{ 'plan-estimate__segment--active': propertyType === opt.value }"
          :aria-pressed="propertyType === opt.value"
          @click="estimate.setPropertyType(opt.value)"
        >
          {{ t(opt.labelKey) }}
        </button>
      </div>
    </fieldset>

    <fieldset class="plan-estimate__group">
      <legend class="field__label">
        {{ t('quickEstimate.repairTypeLabel') }}
      </legend>
      <div class="plan-estimate__segmented plan-estimate__segmented--stack">
        <button
          v-for="value in QUICK_REPAIR_TYPES"
          :key="value"
          type="button"
          class="plan-estimate__segment"
          :class="{ 'plan-estimate__segment--active': repairType === value }"
          :aria-pressed="repairType === value"
          :title="t(REPAIR_HINTS[value])"
          @click="estimate.setRepairType(value)"
        >
          {{ t(REPAIR_LABELS[value]) }}
        </button>
      </div>
      <p class="text-small plan-estimate__hint">
        {{ t(REPAIR_HINTS[repairType]) }}
        <span v-if="isCustomized">· {{ t('quickEstimate.advancedCustomized') }}</span>
      </p>
    </fieldset>

    <fieldset class="plan-estimate__group">
      <legend class="field__label">
        {{ t('quickEstimate.finishLevelLabel') }}
      </legend>
      <div class="plan-estimate__segmented">
        <button
          v-for="opt in FINISH_LEVELS"
          :key="opt.value"
          type="button"
          class="plan-estimate__segment"
          :class="{ 'plan-estimate__segment--active': finishLevel === opt.value }"
          :aria-pressed="finishLevel === opt.value"
          @click="finishLevel = opt.value"
        >
          {{ t(opt.labelKey) }}
        </button>
      </div>
    </fieldset>

    <NuxtLink :to="{ path: '/marketplace', query: { tab: 'masters' }, hash: '#marketplace-sections' }" class="btn btn-secondary plan-estimate__cta">
      <UiIcon name="search" :size="16" />
      {{ t('quickEstimate.findMaster') }}
    </NuxtLink>

    <!-- Обёртка, а не class на компоненте: padding из .calculations--flat и
         отсюда спорили бы при одинаковой специфичности. -->
    <div class="plan-estimate__metrics">
      <BuilderCalculationsSummary flat />
    </div>
  </section>
</template>

<style scoped>
.plan-estimate {
  padding: var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
  background: var(--color-surface);
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.plan-estimate__title {
  margin: 0;
  font-size: var(--font-h3-size);
  line-height: var(--font-h3-line);
  font-weight: 600;
}

.plan-estimate__result {
  padding: var(--space-3);
  border-radius: var(--radius-input);
  background: var(--color-primary-subtle);
}

.plan-estimate__price {
  margin: 0;
  font-size: 22px;
  line-height: 1.25;
  font-weight: 700;
  color: var(--color-text);
  transition: opacity var(--transition-fast);
}

.plan-estimate__price--stale {
  opacity: 0.55;
}

.plan-estimate__breakdown {
  margin: var(--space-2) 0 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.plan-estimate__breakdown div {
  display: flex;
  justify-content: space-between;
  gap: var(--space-3);
  font-size: var(--font-small-size);
}

.plan-estimate__breakdown dt {
  color: var(--color-text-secondary);
}

.plan-estimate__breakdown dd {
  margin: 0;
  font-weight: 500;
}

.plan-estimate__basis,
.plan-estimate__empty,
.plan-estimate__hint {
  margin: var(--space-2) 0 0;
  color: var(--color-text-secondary);
}

.plan-estimate__empty {
  margin: 0;
}

.plan-estimate__group {
  border: none;
  padding: 0;
  margin: 0;
  /* fieldset по умолчанию min-width: min-content — в узком сайдбаре (260px)
     растягивался бы шире карточки по самой длинной кнопке. */
  min-width: 0;
}

.plan-estimate__group .field__label {
  display: block;
  margin-bottom: var(--space-2);
}

.plan-estimate__segmented {
  display: flex;
  padding: 3px;
  border-radius: var(--radius-input);
  background: var(--color-surface-subtle);
  gap: 3px;
}

.plan-estimate__segment {
  flex: 1;
  min-width: 0;
  min-height: 36px;
  padding: 0 var(--space-1);
  border: none;
  border-radius: calc(var(--radius-input) - 2px);
  background: transparent;
  font-family: var(--font-family);
  font-size: var(--font-small-size);
  font-weight: 500;
  color: var(--color-text-secondary);
  cursor: pointer;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Виды ремонта — столбиком: "Косметический/Капитальный/С нуля" в одну строку
   сайдбара не помещаются без обрезки. */
.plan-estimate__segmented--stack {
  flex-direction: column;
}

.plan-estimate__segmented--stack .plan-estimate__segment {
  text-align: left;
  padding: 0 var(--space-3);
}

.plan-estimate__segment--active {
  background: var(--color-surface);
  color: var(--color-primary-hover);
  font-weight: 600;
  box-shadow: 0 1px 3px rgb(0 0 0 / 0.12);
}

.plan-estimate__cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
}

.plan-estimate__metrics {
  padding-top: var(--space-4);
  border-top: 1px solid var(--color-border);
}
</style>
