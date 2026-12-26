<script setup lang="ts">
// Быстрый калькулятор — главный вход продукта (вверху /marketplace для
// гостей и клиентов, и вся страница /renovation-estimate). Один экран, цена
// пересчитывается сама (useQuickEstimate), разумные значения по умолчанию
// дают вилку сразу, без единого клика. Дальше — "Найти мастера"; конструктор
// — необязательный шаг "уточнить смету".
import type { RenovationCondition, RenovationFinishLevel, RenovationPropertyType, RenovationWorkType } from '~/api/types'
import { useQuickEstimate } from '~/composables/useQuickEstimate'
import { loadDraftSummary, type DraftSummary } from '~/utils/builderDraft'
import { planEstimateQuery } from '~/utils/planEstimate'
import { QUICK_REPAIR_TYPES, QUICK_ROOM_COUNTS, QUICK_WORK_TYPES, type QuickRepairType } from '~/utils/quickEstimate'
import { appliedOverridesCount } from '~/utils/priceOverrides'
import { RENOVATION_AREA_MAX, RENOVATION_AREA_MIN, formatRenovationMillions, isValidRenovationArea } from '~/utils/renovationEstimate'

const props = withDefaults(defineProps<{ titleTag?: 'h1' | 'h2' }>(), { titleTag: 'h2' })

const { t, locale } = useI18n()

const {
  propertyType, rooms, area, areaEdited, repairType, finishLevel, condition, works,
  isCustomized, result, loading, error,
  setPropertyType, setRooms, setArea, setRepairType, toggleWork, recalculateNow, dispose,
} = useQuickEstimate()

// Черновик плана живёт в localStorage — читаем только на клиенте.
const draftSummary = ref<DraftSummary | null>(null)
// Жилые комнаты, как в выборе "2 комнаты" выше; если их нет (нарисована
// только кухня) — площадь, а не "0 комнат".
const draftSummaryText = computed(() => {
  const summary = draftSummary.value
  if (!summary) return ''
  if (summary.livingRoomCount > 0) return t('quickEstimate.roomsCount', { count: summary.livingRoomCount }, summary.livingRoomCount)
  return `${Math.round(summary.areaM2).toLocaleString('ru-RU')} ${t('builder.unit.m2')}`
})

onMounted(() => {
  draftSummary.value = loadDraftSummary()
  void recalculateNow()
})
onBeforeUnmount(dispose)

// Телефон: колонка с ценой — под всей формой, и человек, меняя параметры
// вверху, цену не видит. Пока калькулятор на экране, а блок цены — нет,
// внизу экрана висит строка с ценой и "Подробнее" (как строка итогов под
// планом в конструкторе). На широком экране цена и так рядом с формой.
const sectionRef = ref<HTMLElement | null>(null)
const resultRef = ref<HTMLElement | null>(null)
// Следим за самой ценой, а не за всей колонкой: колонка "видна", как только
// на экран попал её первый пиксель, а цена при этом может быть ещё ниже.
const priceRef = ref<HTMLElement | null>(null)
const sectionVisible = ref(false)
const resultVisible = ref(true)
const isNarrow = ref(false)
let observer: IntersectionObserver | null = null
let narrowQuery: MediaQueryList | null = null
const onNarrowChange = (e: MediaQueryListEvent) => { isNarrow.value = e.matches }

onMounted(() => {
  narrowQuery = window.matchMedia?.('(max-width: 899px)') ?? null
  isNarrow.value = narrowQuery?.matches ?? false
  narrowQuery?.addEventListener('change', onNarrowChange)
  if (typeof IntersectionObserver === 'undefined') return
  observer = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.target === sectionRef.value) sectionVisible.value = e.isIntersecting
      if (e.target === priceRef.value) resultVisible.value = e.isIntersecting
    }
  })
  if (sectionRef.value) observer.observe(sectionRef.value)
  if (priceRef.value) observer.observe(priceRef.value)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  narrowQuery?.removeEventListener('change', onNarrowChange)
})

const showStickyPrice = computed(() => isNarrow.value && sectionVisible.value && !resultVisible.value && (result.value !== null || loading.value))

function scrollToResult() {
  resultRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

// Ссылка в конструктор переносит выбор отсюда: число комнат — шаблон списка
// комнат (не нужен, если есть свой черновик — человек продолжает его),
// тип жилья/вид ремонта/отделка (и правки состояния/работ, если были) —
// стартовые параметры "Сметы по плану".
const builderLink = computed(() => ({
  path: '/projects/draft',
  query: {
    ...(draftSummary.value ? {} : { rooms: String(rooms.value) }),
    ...planEstimateQuery({ propertyType: propertyType.value, repairType: repairType.value, finishLevel: finishLevel.value, condition: condition.value, works: works.value }),
  },
}))

const PROPERTY_TYPES: { value: RenovationPropertyType, labelKey: string }[] = [
  { value: 'apartment', labelKey: 'renovationEstimate.propertyTypeApartment' },
  { value: 'house', labelKey: 'renovationEstimate.propertyTypeHouse' },
]

const REPAIR_LABELS: Record<QuickRepairType, { labelKey: string, hintKey: string }> = {
  cosmetic: { labelKey: 'quickEstimate.repairCosmetic', hintKey: 'quickEstimate.repairCosmeticHint' },
  major: { labelKey: 'quickEstimate.repairMajor', hintKey: 'quickEstimate.repairMajorHint' },
  newbuild: { labelKey: 'quickEstimate.repairNewbuild', hintKey: 'quickEstimate.repairNewbuildHint' },
}

const FINISH_LEVELS: { value: RenovationFinishLevel, labelKey: string }[] = [
  { value: 'economy', labelKey: 'renovationEstimate.finishLevelEconomy' },
  { value: 'standard', labelKey: 'renovationEstimate.finishLevelStandard' },
  { value: 'premium', labelKey: 'renovationEstimate.finishLevelPremium' },
]

const CONDITIONS: { value: RenovationCondition, labelKey: string }[] = [
  { value: 'shell', labelKey: 'renovationEstimate.conditionShell' },
  { value: 'pre_finish', labelKey: 'renovationEstimate.conditionPreFinish' },
  { value: 'secondary', labelKey: 'renovationEstimate.conditionSecondary' },
  { value: 'major_repair', labelKey: 'renovationEstimate.conditionMajorRepair' },
]

const WORK_LABELS: Record<RenovationWorkType, string> = {
  walls: 'renovationEstimate.workWalls',
  floor: 'renovationEstimate.workFloor',
  ceiling: 'renovationEstimate.workCeiling',
  electricity: 'renovationEstimate.workElectricity',
  plumbing: 'renovationEstimate.workPlumbing',
  doors: 'renovationEstimate.workDoors',
  other: 'renovationEstimate.workOther',
}

const currencyLabel = computed(() => t('common.currency'))

function range(min: number, max: number): string {
  return t('renovationEstimate.resultRange', {
    min: formatRenovationMillions(min, locale.value),
    max: formatRenovationMillions(max, locale.value),
    currency: currencyLabel.value,
  })
}

const areaError = computed(() => {
  if (area.value === null) return t('renovationEstimate.areaErrorRequired')
  if (!isValidRenovationArea(area.value)) return t('renovationEstimate.areaErrorRange')
  return null
})
const worksError = computed(() => (works.value.length === 0 ? t('renovationEstimate.worksErrorRequired') : null))

function handleAreaInput(event: Event) {
  const raw = (event.target as HTMLInputElement).value.replace(',', '.').trim()
  if (raw === '') {
    setArea(null)
    return
  }
  const value = Number(raw)
  setArea(Number.isFinite(value) ? value : null)
}

const showAdvanced = ref(false)

// Открытая разбивка делает колонку цены выше экрана — тогда она не
// "прилипает" к верху, иначе низ колонки не долистать.
const breakdownOpen = ref(false)
watch(() => result.value?.breakdown, (b) => {
  if (!b) breakdownOpen.value = false
})

const appliedOverrides = computed(() => (result.value?.breakdown ? appliedOverridesCount(result.value.breakdown) : 0))

</script>

<template>
  <section id="quick-estimate" ref="sectionRef" class="quick-estimate" :aria-labelledby="'quick-estimate-title'">
    <div class="quick-estimate__intro">
      <component :is="props.titleTag" id="quick-estimate-title" class="text-h2 quick-estimate__title">
        {{ t('quickEstimate.title') }}
      </component>
      <p class="text-secondary quick-estimate__subtitle">
        {{ t('quickEstimate.subtitle') }}
      </p>
    </div>

    <div class="quick-estimate__body">
      <form class="quick-estimate__form" novalidate @submit.prevent>
        <div class="quick-estimate__row">
          <fieldset class="quick-estimate__group">
            <legend class="field__label">
              {{ t('quickEstimate.propertyTypeLabel') }}
            </legend>
            <div class="quick-estimate__segmented">
              <button
                v-for="opt in PROPERTY_TYPES"
                :key="opt.value"
                type="button"
                class="quick-estimate__segment"
                :class="{ 'quick-estimate__segment--active': propertyType === opt.value }"
                :aria-pressed="propertyType === opt.value"
                @click="setPropertyType(opt.value)"
              >
                {{ t(opt.labelKey) }}
              </button>
            </div>
          </fieldset>

          <fieldset class="quick-estimate__group">
            <legend class="field__label">
              {{ t('quickEstimate.roomsLabel') }}
            </legend>
            <div class="quick-estimate__segmented">
              <button
                v-for="n in QUICK_ROOM_COUNTS"
                :key="n"
                type="button"
                class="quick-estimate__segment"
                :class="{ 'quick-estimate__segment--active': rooms === n }"
                :aria-pressed="rooms === n"
                @click="setRooms(n)"
              >
                {{ n === 4 ? t('quickEstimate.roomsMore') : n }}
              </button>
            </div>
          </fieldset>
        </div>

        <label class="field quick-estimate__area">
          <span class="field__label">{{ t('quickEstimate.areaLabel') }}</span>
          <span class="quick-estimate__area-input">
            <input
              :value="area ?? ''"
              type="number"
              inputmode="decimal"
              :min="RENOVATION_AREA_MIN"
              :max="RENOVATION_AREA_MAX"
              step="1"
              class="input"
              :aria-invalid="areaError ? 'true' : undefined"
              @input="handleAreaInput"
            >
            <span class="quick-estimate__unit" aria-hidden="true">м²</span>
          </span>
          <span v-if="areaError" class="field__error">{{ areaError }}</span>
          <span v-else class="text-caption text-muted">{{ t(areaEdited ? 'quickEstimate.areaOwnHint' : 'quickEstimate.areaHint') }}</span>
        </label>

        <fieldset class="quick-estimate__group">
          <legend class="field__label">
            {{ t('quickEstimate.repairTypeLabel') }}
          </legend>
          <div class="quick-estimate__repair">
            <button
              v-for="type in QUICK_REPAIR_TYPES"
              :key="type"
              type="button"
              class="quick-estimate__repair-option"
              :class="{ 'quick-estimate__repair-option--active': repairType === type }"
              :aria-pressed="repairType === type"
              @click="setRepairType(type)"
            >
              <span class="quick-estimate__repair-label">{{ t(REPAIR_LABELS[type].labelKey) }}</span>
              <span class="quick-estimate__repair-hint">{{ t(REPAIR_LABELS[type].hintKey) }}</span>
            </button>
          </div>
        </fieldset>

        <fieldset class="quick-estimate__group">
          <legend class="field__label">
            {{ t('quickEstimate.finishLevelLabel') }}
          </legend>
          <div class="quick-estimate__segmented">
            <button
              v-for="opt in FINISH_LEVELS"
              :key="opt.value"
              type="button"
              class="quick-estimate__segment"
              :class="{ 'quick-estimate__segment--active': finishLevel === opt.value }"
              :aria-pressed="finishLevel === opt.value"
              @click="finishLevel = opt.value"
            >
              {{ t(opt.labelKey) }}
            </button>
          </div>
        </fieldset>

        <div class="quick-estimate__advanced">
          <button
            type="button"
            class="quick-estimate__advanced-toggle"
            :aria-expanded="showAdvanced"
            aria-controls="quick-estimate-advanced"
            @click="showAdvanced = !showAdvanced"
          >
            <UiIcon name="sort" :size="16" />
            {{ t('quickEstimate.advancedToggle') }}
            <span v-if="isCustomized" class="quick-estimate__badge">{{ t('quickEstimate.advancedCustomized') }}</span>
            <UiIcon name="chevron-left" :size="14" class="quick-estimate__chevron" :class="{ 'quick-estimate__chevron--open': showAdvanced }" />
          </button>

          <div v-show="showAdvanced" id="quick-estimate-advanced" class="quick-estimate__advanced-body">
            <fieldset class="quick-estimate__group">
              <legend class="field__label">
                {{ t('quickEstimate.conditionLabel') }}
              </legend>
              <div class="quick-estimate__chips">
                <button
                  v-for="opt in CONDITIONS"
                  :key="opt.value"
                  type="button"
                  class="quick-estimate__chip"
                  :class="{ 'quick-estimate__chip--active': condition === opt.value }"
                  :aria-pressed="condition === opt.value"
                  @click="condition = opt.value"
                >
                  {{ t(opt.labelKey) }}
                </button>
              </div>
            </fieldset>

            <fieldset class="quick-estimate__group">
              <legend class="field__label">
                {{ t('quickEstimate.worksLabel') }}
              </legend>
              <div class="quick-estimate__chips">
                <button
                  v-for="work in QUICK_WORK_TYPES"
                  :key="work"
                  type="button"
                  class="quick-estimate__chip"
                  :class="{ 'quick-estimate__chip--active': works.includes(work) }"
                  :aria-pressed="works.includes(work)"
                  @click="toggleWork(work)"
                >
                  <UiIcon v-if="works.includes(work)" name="check" :size="14" />
                  {{ t(WORK_LABELS[work]) }}
                </button>
              </div>
              <span v-if="worksError" class="field__error">{{ worksError }}</span>
            </fieldset>
          </div>
        </div>
      </form>

      <aside ref="resultRef" class="quick-estimate__result" :class="{ 'quick-estimate__result--static': breakdownOpen }">
        <!-- aria-live — только на цене: в разбивке ниже поля ввода. -->
        <div ref="priceRef" class="quick-estimate__live" aria-live="polite" :aria-busy="loading">
          <p class="text-caption text-muted quick-estimate__result-label">
            {{ t('quickEstimate.resultLabel') }}
          </p>

          <template v-if="result">
            <p class="quick-estimate__price" :class="{ 'quick-estimate__price--stale': loading }">
              ≈ {{ range(result.minAmount, result.maxAmount) }}
            </p>
            <p v-if="appliedOverrides > 0" class="text-caption quick-estimate__own-prices">
              {{ t('estimateBreakdown.yourPricesBadge', { count: appliedOverrides }) }}
            </p>
            <!-- Без разбивки (старый backend) — "Работы / Материалы" здесь; с
                 разбивкой они внутри неё, чтобы не перегружать колонку. -->
            <dl v-if="!result.breakdown" class="quick-estimate__breakdown">
              <div>
                <dt>{{ t('renovationEstimate.laborLabel') }}</dt>
                <dd>{{ range(result.labor.minAmount, result.labor.maxAmount) }}</dd>
              </div>
              <div>
                <dt>{{ t('renovationEstimate.materialsLabel') }}</dt>
                <dd>{{ range(result.materials.minAmount, result.materials.maxAmount) }}</dd>
              </div>
            </dl>
          </template>
          <p v-else-if="loading" class="quick-estimate__price quick-estimate__price--stale">
            {{ t('quickEstimate.calculating') }}
          </p>
          <p v-else-if="error" class="field__error quick-estimate__error">
            {{ error }}
          </p>
          <p v-else class="text-secondary quick-estimate__placeholder">
            {{ t('quickEstimate.fillToSeePrice') }}
          </p>
        </div>

        <!-- Из чего сложилась цена: внутри — цена за м², "Работы / Материалы"
             и позиции. Свёрнуто по умолчанию: в колонке на виду только
             вилка цены и следующий шаг. -->
        <RenovationEstimateBreakdown
          v-if="result?.breakdown"
          :breakdown="result.breakdown"
          :loading="loading"
          :basis-source="result.basis?.source ?? null"
          @toggle="open => breakdownOpen = open"
        >
          <template #summary>
          <p class="text-small text-secondary quick-estimate__per-m2">
            {{ t('quickEstimate.perM2', {
              range: t('renovationEstimate.resultPerM2Range', {
                min: formatRenovationMillions(result!.minAmountPerM2, locale),
                max: formatRenovationMillions(result!.maxAmountPerM2, locale),
                currency: currencyLabel,
              }),
            }) }}
          </p>
          <dl class="quick-estimate__breakdown">
            <div>
              <dt>{{ t('renovationEstimate.laborLabel') }}</dt>
              <dd>{{ range(result!.labor.minAmount, result!.labor.maxAmount) }}</dd>
            </div>
            <div>
              <dt>{{ t('renovationEstimate.materialsLabel') }}</dt>
              <dd>{{ range(result!.materials.minAmount, result!.materials.maxAmount) }}</dd>
            </div>
          </dl>
          </template>
        </RenovationEstimateBreakdown>

        <!-- Главный шаг после цены — конструктор: план даёт смету точнее.
             builderLink: ?rooms — шаблон списка комнат, ?type/repair/finish —
             стартовые параметры "Сметы по плану". "Найти мастера" здесь нет:
             она в карточке сметы внутри конструктора. -->
        <NuxtLink :to="builderLink" class="btn btn-primary quick-estimate__cta">
          <UiIcon name="grid-2d" :size="18" />
          {{ draftSummary ? t('quickEstimate.continuePlan', { rooms: draftSummaryText }) : t('quickEstimate.refineInBuilder') }}
        </NuxtLink>
        <p class="text-small text-secondary quick-estimate__cta-hint">
          {{ t('quickEstimate.refineHint') }}
        </p>

        <!-- Коротко; полная оговорка — в title. "Тарифы пока тестовые" убрать,
             когда в админке будут реальные цены. -->
        <p class="text-caption text-muted quick-estimate__disclaimer" :title="t('renovationEstimate.resultDisclaimer')">
          {{ t('quickEstimate.shortDisclaimer') }} {{ t('builder.planEstimate.basisTariffs') }}
        </p>
      </aside>
    </div>

    <!-- Строка цены внизу экрана на телефоне (см. showStickyPrice). -->
    <Teleport to="body">
      <Transition name="quick-sticky">
        <div v-if="showStickyPrice" class="quick-sticky" role="region" :aria-label="t('quickEstimate.resultLabel')">
          <div class="quick-sticky__text">
            <span class="text-caption quick-sticky__label">{{ t('quickEstimate.resultLabel') }}</span>
            <strong class="quick-sticky__price" :class="{ 'quick-sticky__price--stale': loading }">
              {{ result ? `≈ ${range(result.minAmount, result.maxAmount)}` : t('quickEstimate.calculating') }}
            </strong>
          </div>
          <button type="button" class="btn btn-primary btn-sm quick-sticky__more" @click="scrollToResult">
            {{ t('quickEstimate.stickyMore') }}
          </button>
        </div>
      </Transition>
    </Teleport>
  </section>
</template>

<style scoped>
.quick-estimate {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  padding: var(--space-5);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-surface);
}

.quick-estimate__intro {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.quick-estimate__title,
.quick-estimate__subtitle {
  margin: 0;
}

/* minmax(0, 1fr), а не неявная колонка auto: auto растёт до min-content
   самого широкого блока (кнопка без переноса, сегменты), и на iPhone вся
   колонка вылезала за правый край экрана. */
.quick-estimate__body {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-5);
}

@media (min-width: 900px) {
  .quick-estimate__body {
    grid-template-columns: minmax(0, 1fr) 340px;
    align-items: start;
  }

  .quick-estimate__result:not(.quick-estimate__result--static) {
    position: sticky;
    top: var(--space-4);
  }
}

.quick-estimate__form {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
}

.quick-estimate__row {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-4);
}

@media (min-width: 560px) {
  .quick-estimate__row {
    grid-template-columns: auto 1fr;
  }
}

.quick-estimate__group {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
  margin: 0;
  padding: 0;
  border: none;
}

.quick-estimate__group > legend {
  padding: 0;
  margin-bottom: var(--space-2);
}

/* Сегментированный переключатель: крупные зоны нажатия (44px) под палец. */
.quick-estimate__segmented {
  display: flex;
  min-width: 0;
  padding: 3px;
  border-radius: var(--radius-input);
  background: var(--color-surface-subtle);
  gap: 3px;
}

.quick-estimate__segment {
  flex: 1;
  min-width: 0;
  min-height: 40px;
  padding: 0 var(--space-3);
  border: none;
  border-radius: calc(var(--radius-input) - 2px);
  background: transparent;
  font-family: var(--font-family);
  font-size: var(--font-body-size);
  font-weight: 500;
  color: var(--color-text-secondary);
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: background var(--transition-fast), color var(--transition-fast), box-shadow var(--transition-fast);
}

.quick-estimate__segment--active {
  background: var(--color-surface);
  color: var(--color-primary-hover);
  font-weight: 600;
  box-shadow: 0 1px 3px rgb(0 0 0 / 0.12);
}

.quick-estimate__area {
  max-width: 260px;
}

.quick-estimate__area-input {
  position: relative;
  display: flex;
  align-items: center;
}

.quick-estimate__area-input .input {
  padding-right: var(--space-10);
}

.quick-estimate__unit {
  position: absolute;
  right: var(--space-4);
  color: var(--color-text-muted);
  pointer-events: none;
}

.quick-estimate__repair {
  display: grid;
  gap: var(--space-2);
}

@media (min-width: 560px) {
  .quick-estimate__repair {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.quick-estimate__repair-option {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 2px;
  min-height: 56px;
  padding: var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-surface);
  font-family: var(--font-family);
  text-align: left;
  cursor: pointer;
  transition: border-color var(--transition-fast), background var(--transition-fast);
}

.quick-estimate__repair-label {
  font-size: var(--font-body-size);
  font-weight: 600;
  color: var(--color-text);
}

.quick-estimate__repair-hint {
  font-size: var(--font-caption-size);
  color: var(--color-text-muted);
}

.quick-estimate__repair-option--active {
  border-color: var(--color-primary);
  background: var(--color-primary-subtle);
}

.quick-estimate__repair-option--active .quick-estimate__repair-label {
  color: var(--color-primary-hover);
}

.quick-estimate__advanced {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.quick-estimate__advanced-toggle {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  min-height: 44px;
  padding: 0;
  border: none;
  background: none;
  font-family: var(--font-family);
  font-size: var(--font-body-size);
  font-weight: 500;
  color: var(--color-primary);
  cursor: pointer;
}

.quick-estimate__badge {
  padding: 1px var(--space-2);
  border-radius: 999px;
  background: var(--color-primary-subtle);
  font-size: var(--font-caption-size);
}

.quick-estimate__chevron {
  transform: rotate(-90deg);
  transition: transform var(--transition-fast);
}

.quick-estimate__chevron--open {
  transform: rotate(90deg);
}

.quick-estimate__advanced-body {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.quick-estimate__chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.quick-estimate__chip {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  min-height: 40px;
  padding: 0 var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: 999px;
  background: var(--color-surface);
  font-family: var(--font-family);
  font-size: var(--font-small-size);
  font-weight: 500;
  color: var(--color-text);
  cursor: pointer;
}

.quick-estimate__chip--active {
  border-color: var(--color-primary);
  background: var(--color-primary-subtle);
  color: var(--color-primary-hover);
}

.quick-estimate__live {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: var(--space-3);
}

.quick-estimate__result {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
  padding: var(--space-5);
  border-radius: var(--radius-card);
  background: var(--color-primary-subtle);
}

.quick-estimate__result-label,
.quick-estimate__per-m2,
.quick-estimate__placeholder,
.quick-estimate__error,
.quick-estimate__own-prices {
  margin: 0;
  color: var(--color-primary-hover);
  font-weight: 600;
}

.quick-estimate__disclaimer {
  margin: 0;
}

.quick-estimate__price {
  margin: 0;
  font-size: var(--font-h1-size);
  line-height: 1.2;
  font-weight: 700;
  color: var(--color-graphite);
  transition: opacity var(--transition-fast);
}

.quick-estimate__price--stale {
  opacity: 0.5;
}

.quick-estimate__breakdown {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: var(--space-3);
  margin: 0;
}

.quick-estimate__breakdown dt {
  font-size: var(--font-caption-size);
  color: var(--color-text-muted);
}

.quick-estimate__breakdown dd {
  margin: 0;
  font-size: var(--font-small-size);
  font-weight: 600;
  color: var(--color-text);
}

/* .btn не переносит текст; «Продолжить свой план · 2 комнаты» на узком
   экране длиннее кнопки — пусть переносится. */
.quick-estimate__cta {
  width: 100%;
  min-height: 52px;
  white-space: normal;
  text-align: center;
  margin-top: var(--space-1);
}

.quick-estimate__cta-hint {
  margin: calc(-1 * var(--space-1)) 0 0;
  text-align: center;
}

.quick-sticky {
  position: fixed;
  left: var(--space-3);
  right: var(--space-3);
  bottom: calc(var(--space-3) + env(safe-area-inset-bottom, 0px));
  z-index: 900;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-2) var(--space-2) var(--space-2) var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-surface);
  box-shadow: 0 6px 24px rgb(0 0 0 / 0.16);
}

.quick-sticky__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.quick-sticky__label {
  color: var(--color-primary-hover);
  font-weight: 600;
}

.quick-sticky__price {
  font-size: var(--font-body-lg-size);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: opacity var(--transition-fast);
}

.quick-sticky__price--stale {
  opacity: 0.55;
}

.quick-sticky__more {
  flex-shrink: 0;
  min-height: 40px;
}

.quick-sticky-enter-active,
.quick-sticky-leave-active {
  transition: transform 200ms ease, opacity 200ms ease;
}

.quick-sticky-enter-from,
.quick-sticky-leave-to {
  transform: translateY(16px);
  opacity: 0;
}

@media (max-width: 559px) {
  .quick-estimate {
    padding: var(--space-4);
  }
}
</style>
