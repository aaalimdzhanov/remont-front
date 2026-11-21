<script setup lang="ts">
// Строка итогов под планом (<1100px, где сайдбар уезжает далеко вниз):
// цена по плану + площадь/комнаты, "Подробнее" открывает карточку
// "Смета по плану" как bottom sheet (состояние sheetOpen — в общем
// usePlanEstimate из Builder.vue). На desktop скрыта CSS'ом в Builder.vue:
// там карточка и так видна в сайдбаре.
import { PLAN_ESTIMATE_KEY } from '~/composables/usePlanEstimate'
import { formatRenovationMillions } from '~/utils/renovationEstimate'
import { countLivingRooms } from '~/utils/roomList'

const emit = defineEmits<{ open: [] }>()

const { result, loading, planArea, areaOutOfRange } = inject(PLAN_ESTIMATE_KEY)!
const { document: buildingDocument } = useBuilding()
const { t, locale } = useI18n()

// Жилые комнаты, а не все помещения: типовая двушка — "2 комнаты", не "5".
const roomCount = computed(() => countLivingRooms(buildingDocument.value.building.rooms))

const priceText = computed(() => {
  if (areaOutOfRange.value) return t('builder.planEstimate.areaOutOfRangeShort')
  if (planArea.value === null) return t('builder.planEstimate.emptyShort')
  if (!result.value) return loading.value ? t('quickEstimate.calculating') : '—'
  return '≈ ' + t('renovationEstimate.resultRange', {
    min: formatRenovationMillions(result.value.minAmount, locale.value),
    max: formatRenovationMillions(result.value.maxAmount, locale.value),
    currency: t('common.currency'),
  })
})

// Без жилых комнат (только кухня/санузел) — одна площадь, без "0 комнат".
const metaText = computed(() => {
  const area = `${(planArea.value ?? 0).toLocaleString('ru-RU')} ${t('builder.unit.m2')}`
  if (roomCount.value === 0) return area
  return `${area} · ${t('quickEstimate.roomsCount', { count: roomCount.value }, roomCount.value)}`
})
</script>

<template>
  <div class="plan-bar" aria-live="polite">
    <div class="plan-bar__text">
      <span class="plan-bar__label text-small">{{ t('builder.planEstimate.title') }}</span>
      <strong class="plan-bar__price" :class="{ 'plan-bar__price--stale': loading && !!result }">{{ priceText }}</strong>
      <span class="plan-bar__meta text-small">{{ metaText }}</span>
    </div>
    <button type="button" class="btn btn-secondary btn-sm plan-bar__more" @click="emit('open')">
      {{ t('builder.planEstimate.more') }}
    </button>
  </div>
</template>

<style scoped>
.plan-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
  background: var(--color-surface);
}

.plan-bar__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.plan-bar__label,
.plan-bar__meta {
  color: var(--color-text-secondary);
}

.plan-bar__price {
  font-size: var(--font-body-lg-size, 17px);
  line-height: 1.3;
  transition: opacity var(--transition-fast);
}

.plan-bar__price--stale {
  opacity: 0.55;
}

.plan-bar__more {
  flex-shrink: 0;
}
</style>
