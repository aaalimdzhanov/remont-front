<script setup lang="ts">
// /admin/work-types — виды работ каталога и цена работы за единицу по трём
// уровням отделки. Вид работ не удаляется (на него ссылаются проекты и
// смета), только выключается (is_active=false).
import type { AdminMeasurementSource, AdminPrice, AdminQuantityMode, AdminWorkType, AdminWorkUnit } from '~/api/adminTypes'
import type { ApiError } from '~/api/types'
import {
  ADMIN_MEASUREMENT_SOURCES,
  adminModesForSource,
  adminSlugify,
  adminUnitsForSource,
  formatAdminMoney,
  validateAdminWorkType,
  type AdminFieldErrors,
} from '~/utils/adminCatalog'

definePageMeta({ middleware: 'admin', layout: 'admin' })

const { t } = useI18n()
useHead({ title: computed(() => t('admin.nav.workTypes')) })
const route = useRoute()

const { workTypes, categories, categoryById, estimateWorks, loading, loadError, loadCatalog, saveWorkType, saveWorkTypePrice } = useAdminCatalog()

const search = ref(typeof route.query.q === 'string' ? route.query.q : '')
const categoryFilter = ref('')
const showInactive = ref(true)

const usedInEstimate = computed(() => new Set(estimateWorks.value.map(e => e.workTypeId)))

const rows = computed(() => {
  const q = search.value.trim().toLowerCase()
  return workTypes.value
    .filter(w => (showInactive.value || w.isActive)
      && (!categoryFilter.value || w.categoryId === categoryFilter.value)
      && (!q || w.name.toLowerCase().includes(q) || w.slug.includes(q)))
    .sort((a, b) => {
      const ca = categoryById.value.get(a.categoryId)?.sortOrder ?? 0
      const cb = categoryById.value.get(b.categoryId)?.sortOrder ?? 0
      return ca - cb || a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)
    })
})

// ---- Форма вида работ ----
const editing = ref<AdminWorkType | null>(null)
const formOpen = ref(false)
const saving = ref(false)
const saveError = ref<ApiError | null>(null)
const errors = ref<AdminFieldErrors>({})
const slugTouched = ref(false)
const form = reactive({
  categoryId: '',
  name: '',
  slug: '',
  unit: 'm2' as AdminWorkUnit,
  measurementSource: 'floor_area' as AdminMeasurementSource,
  quantityMode: 'automatic' as AdminQuantityMode,
  sortOrder: '0',
  isActive: true,
})

const unitOptions = computed(() => adminUnitsForSource(form.measurementSource))
const modeOptions = computed(() => adminModesForSource(form.measurementSource))

// Смена источника сразу подставляет совместимые единицу и режим.
watch(() => form.measurementSource, () => {
  if (!unitOptions.value.includes(form.unit)) form.unit = unitOptions.value[0]!
  if (!modeOptions.value.includes(form.quantityMode)) form.quantityMode = modeOptions.value[0]!
})
watch(() => form.name, (name) => {
  if (!editing.value && !slugTouched.value) form.slug = adminSlugify(name)
})

function openForm(item: AdminWorkType | null) {
  editing.value = item
  form.categoryId = item?.categoryId ?? (categoryFilter.value || categories.value.find(c => c.isActive)?.id || '')
  form.name = item?.name ?? ''
  form.slug = item?.slug ?? ''
  form.measurementSource = item?.measurementSource ?? 'floor_area'
  form.unit = item?.unit ?? 'm2'
  form.quantityMode = item?.quantityMode ?? 'automatic'
  form.sortOrder = String(item?.sortOrder ?? (workTypes.value.length + 1))
  form.isActive = item?.isActive ?? true
  slugTouched.value = !!item
  errors.value = {}
  saveError.value = null
  formOpen.value = true
}

async function submitForm() {
  errors.value = validateAdminWorkType(form)
  if (Object.keys(errors.value).length > 0) return
  saving.value = true
  saveError.value = await saveWorkType(editing.value?.id ?? null, {
    categoryId: form.categoryId,
    name: form.name.trim(),
    slug: form.slug,
    unit: form.unit,
    measurementSource: form.measurementSource,
    quantityMode: form.quantityMode,
    sortOrder: Number(form.sortOrder),
    isActive: form.isActive,
  })
  saving.value = false
  if (!saveError.value) formOpen.value = false
}

// ---- Цена ----
const priceItem = ref<AdminWorkType | null>(null)
const priceSaving = ref(false)
const priceError = ref<ApiError | null>(null)

function openPrice(item: AdminWorkType) {
  priceItem.value = item
  priceError.value = null
}

async function submitPrice(price: AdminPrice) {
  if (!priceItem.value) return
  priceSaving.value = true
  priceError.value = await saveWorkTypePrice(priceItem.value.id, price)
  priceSaving.value = false
  if (!priceError.value) priceItem.value = null
}
</script>

<template>
  <div>
    <div class="admin-page__head">
      <div>
        <h1 class="text-h1 admin-page__title">
          {{ t('admin.nav.workTypes') }}
        </h1>
        <p class="admin-page__lead text-small">
          {{ t('admin.workTypes.lead') }}
        </p>
      </div>
      <button type="button" class="btn btn-primary" :disabled="categories.length === 0" @click="openForm(null)">
        <UiIcon name="plus" :size="16" />
        {{ t('admin.workTypes.add') }}
      </button>
    </div>

    <div class="admin-toolbar">
      <input v-model="search" type="search" class="input" :placeholder="t('admin.common.search')">
      <select v-model="categoryFilter" class="input">
        <option value="">
          {{ t('admin.common.allCategories') }}
        </option>
        <option v-for="c in categories" :key="c.id" :value="c.id">
          {{ c.name }}
        </option>
      </select>
      <label class="admin-check">
        <input v-model="showInactive" type="checkbox">
        {{ t('admin.common.showInactive') }}
      </label>
    </div>

    <div v-if="loadError" class="admin-state">
      <p>{{ loadError.message }}</p>
      <button type="button" class="btn btn-secondary" @click="loadCatalog(true)">
        {{ t('common.retry') }}
      </button>
    </div>
    <p v-else-if="loading && workTypes.length === 0" class="admin-state">
      {{ t('common.loading') }}
    </p>
    <p v-else-if="rows.length === 0" class="admin-state">
      {{ t('admin.common.empty') }}
    </p>

    <div v-else class="admin-table-wrap">
      <table class="admin-table">
        <thead>
          <tr>
            <th>{{ t('admin.fields.name') }}</th>
            <th>{{ t('admin.fields.measurement') }}</th>
            <th class="admin-num">
              {{ t('renovationEstimate.finishLevelEconomy') }}
            </th>
            <th class="admin-num">
              {{ t('renovationEstimate.finishLevelStandard') }}
            </th>
            <th class="admin-num">
              {{ t('renovationEstimate.finishLevelPremium') }}
            </th>
            <th>{{ t('admin.fields.status') }}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          <tr v-for="w in rows" :key="w.id" :class="{ 'admin-row--inactive': !w.isActive }">
            <td>
              {{ w.name }}
              <span class="admin-sub">{{ categoryById.get(w.categoryId)?.name ?? '—' }} · <code class="admin-code">{{ w.slug }}</code></span>
            </td>
            <td>
              {{ t(`admin.sources.${w.measurementSource}`) }}
              <span class="admin-sub">{{ t(`admin.units.${w.unit}`) }} · {{ t(`admin.modes.${w.quantityMode}`) }}</span>
            </td>
            <template v-if="w.price">
              <td class="admin-num">
                {{ formatAdminMoney(w.price.economy) }}
              </td>
              <td class="admin-num">
                {{ formatAdminMoney(w.price.standard) }}
              </td>
              <td class="admin-num">
                {{ formatAdminMoney(w.price.premium) }}
              </td>
            </template>
            <td v-else colspan="3" class="admin-num">
              <span class="admin-badge" :class="{ 'admin-badge--warning': w.isActive && usedInEstimate.has(w.id) }">{{ t('admin.overview.noPrice') }}</span>
            </td>
            <td>
              <span class="admin-badge" :class="w.isActive ? 'admin-badge--success' : ''">
                {{ t(w.isActive ? 'admin.common.active' : 'admin.common.inactive') }}
              </span>
              <span v-if="usedInEstimate.has(w.id)" class="admin-sub">{{ t('admin.workTypes.inEstimate') }}</span>
            </td>
            <td class="admin-actions">
              <button type="button" class="btn btn-secondary btn-sm" @click="openPrice(w)">
                <UiIcon name="coins" :size="14" />
                {{ t('admin.common.price') }}
              </button>
              <button type="button" class="btn btn-ghost btn-sm" :aria-label="t('admin.common.edit')" @click="openForm(w)">
                <UiIcon name="edit" :size="14" />
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <AdminFormDialog
      :open="formOpen"
      :title="t(editing ? 'admin.workTypes.editTitle' : 'admin.workTypes.addTitle')"
      :saving="saving"
      :error="saveError"
      @submit="submitForm"
      @close="formOpen = false"
    >
      <label class="field">
        <span class="field__label">{{ t('admin.fields.category') }}</span>
        <select v-model="form.categoryId" class="input">
          <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.name }}{{ c.isActive ? '' : ` (${t('admin.common.inactive')})` }}</option>
        </select>
        <span v-if="errors.categoryId" class="field__error">{{ t(errors.categoryId) }}</span>
      </label>
      <label class="field">
        <span class="field__label">{{ t('admin.fields.name') }}</span>
        <input v-model="form.name" class="input" autocomplete="off">
        <span v-if="errors.name" class="field__error">{{ t(errors.name) }}</span>
      </label>
      <div class="admin-form__row">
        <label class="field">
          <span class="field__label">{{ t('admin.fields.slug') }}</span>
          <input v-model="form.slug" class="input" autocomplete="off" spellcheck="false" @input="slugTouched = true">
          <span v-if="errors.slug" class="field__error">{{ t(errors.slug) }}</span>
          <span v-else class="admin-form__hint">{{ t('admin.fields.slugHint') }}</span>
        </label>
        <label class="field">
          <span class="field__label">{{ t('admin.fields.sortOrder') }}</span>
          <input v-model="form.sortOrder" class="input" inputmode="numeric">
          <span v-if="errors.sortOrder" class="field__error">{{ t(errors.sortOrder) }}</span>
        </label>
      </div>
      <label class="field">
        <span class="field__label">{{ t('admin.fields.measurementSource') }}</span>
        <select v-model="form.measurementSource" class="input">
          <option v-for="s in ADMIN_MEASUREMENT_SOURCES" :key="s" :value="s">{{ t(`admin.sources.${s}`) }}</option>
        </select>
        <span class="admin-form__hint">{{ t('admin.workTypes.sourceHint') }}</span>
      </label>
      <div class="admin-form__row">
        <label class="field">
          <span class="field__label">{{ t('admin.fields.unit') }}</span>
          <select v-model="form.unit" class="input" :disabled="unitOptions.length === 1">
            <option v-for="u in unitOptions" :key="u" :value="u">{{ t(`admin.units.${u}`) }}</option>
          </select>
          <span v-if="errors.unit" class="field__error">{{ t(errors.unit) }}</span>
        </label>
        <label class="field">
          <span class="field__label">{{ t('admin.fields.quantityMode') }}</span>
          <select v-model="form.quantityMode" class="input" :disabled="modeOptions.length === 1">
            <option v-for="m in modeOptions" :key="m" :value="m">{{ t(`admin.modes.${m}`) }}</option>
          </select>
          <span v-if="errors.quantityMode" class="field__error">{{ t(errors.quantityMode) }}</span>
        </label>
      </div>
      <label class="admin-check">
        <input v-model="form.isActive" type="checkbox">
        {{ t('admin.fields.isActive') }}
      </label>
      <p v-if="!editing" class="admin-form__hint">
        {{ t('admin.workTypes.priceAfterCreate') }}
      </p>
    </AdminFormDialog>

    <AdminPriceDialog
      :open="priceItem !== null"
      :title="t('admin.workTypes.priceTitle', { name: priceItem?.name ?? '' })"
      :unit-label="priceItem ? t(`admin.units.${priceItem.unit}`) : ''"
      :price="priceItem?.price ?? null"
      :saving="priceSaving"
      :error="priceError"
      @save="submitPrice"
      @close="priceItem = null"
    />
  </div>
</template>
