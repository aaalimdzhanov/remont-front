<script setup lang="ts">
// /admin/materials — материалы и цена за единицу материала по трём уровням
// отделки. Расход материала на единицу работы — на /admin/norms. Материал
// не удаляется, только выключается.
import type { AdminMaterial, AdminMaterialUnit, AdminPrice } from '~/api/adminTypes'
import type { ApiError } from '~/api/types'
import { ADMIN_MATERIAL_UNITS, adminSlugify, formatAdminMoney, validateAdminMaterial, type AdminFieldErrors } from '~/utils/adminCatalog'

definePageMeta({ middleware: 'admin', layout: 'admin' })

const { t } = useI18n()
useHead({ title: computed(() => t('admin.nav.materials')) })
const route = useRoute()

const { materials, norms, loading, loadError, loadCatalog, saveMaterial, saveMaterialPrice } = useAdminCatalog()

const search = ref(typeof route.query.q === 'string' ? route.query.q : '')
const categoryFilter = ref('')
const showInactive = ref(true)

const materialCategories = computed(() => [...new Set(materials.value.map(m => m.category))].sort())
const normCount = computed(() => {
  const counts = new Map<string, number>()
  for (const n of norms.value) counts.set(n.materialId, (counts.get(n.materialId) ?? 0) + 1)
  return counts
})

const rows = computed(() => {
  const q = search.value.trim().toLowerCase()
  return materials.value
    .filter(m => (showInactive.value || m.isActive)
      && (!categoryFilter.value || m.category === categoryFilter.value)
      && (!q || m.name.toLowerCase().includes(q) || m.code.includes(q)))
    .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name))
})

// ---- Форма материала ----
const editing = ref<AdminMaterial | null>(null)
const formOpen = ref(false)
const saving = ref(false)
const saveError = ref<ApiError | null>(null)
const errors = ref<AdminFieldErrors>({})
const codeTouched = ref(false)
const form = reactive({
  code: '',
  name: '',
  category: '',
  unit: 'kg' as AdminMaterialUnit,
  description: '',
  isActive: true,
})

watch(() => form.name, (name) => {
  if (!editing.value && !codeTouched.value) form.code = adminSlugify(name, '_')
})

function openForm(item: AdminMaterial | null) {
  editing.value = item
  form.code = item?.code ?? ''
  form.name = item?.name ?? ''
  form.category = item?.category ?? categoryFilter.value
  form.unit = item?.unit ?? 'kg'
  form.description = item?.description ?? ''
  form.isActive = item?.isActive ?? true
  codeTouched.value = !!item
  errors.value = {}
  saveError.value = null
  formOpen.value = true
}

async function submitForm() {
  errors.value = validateAdminMaterial(form)
  if (Object.keys(errors.value).length > 0) return
  saving.value = true
  const description = form.description.trim()
  saveError.value = await saveMaterial(editing.value?.id ?? null, {
    code: form.code,
    name: form.name.trim(),
    category: form.category.trim(),
    unit: form.unit,
    description: description || null,
    isActive: form.isActive,
  })
  saving.value = false
  if (!saveError.value) formOpen.value = false
}

// ---- Цена ----
const priceItem = ref<AdminMaterial | null>(null)
const priceSaving = ref(false)
const priceError = ref<ApiError | null>(null)

function openPrice(item: AdminMaterial) {
  priceItem.value = item
  priceError.value = null
}

async function submitPrice(price: AdminPrice) {
  if (!priceItem.value) return
  priceSaving.value = true
  priceError.value = await saveMaterialPrice(priceItem.value.id, price)
  priceSaving.value = false
  if (!priceError.value) priceItem.value = null
}
</script>

<template>
  <div>
    <div class="admin-page__head">
      <div>
        <h1 class="text-h1 admin-page__title">
          {{ t('admin.nav.materials') }}
        </h1>
        <p class="admin-page__lead text-small">
          {{ t('admin.materials.lead') }}
        </p>
      </div>
      <button type="button" class="btn btn-primary" @click="openForm(null)">
        <UiIcon name="plus" :size="16" />
        {{ t('admin.materials.add') }}
      </button>
    </div>

    <div class="admin-toolbar">
      <input v-model="search" type="search" class="input" :placeholder="t('admin.common.search')">
      <select v-model="categoryFilter" class="input">
        <option value="">
          {{ t('admin.common.allCategories') }}
        </option>
        <option v-for="c in materialCategories" :key="c" :value="c">
          {{ c }}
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
    <p v-else-if="loading && materials.length === 0" class="admin-state">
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
            <th>{{ t('admin.fields.unit') }}</th>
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
          <tr v-for="m in rows" :key="m.id" :class="{ 'admin-row--inactive': !m.isActive }">
            <td>
              {{ m.name }}
              <span class="admin-sub">{{ m.category }} · <code class="admin-code">{{ m.code }}</code></span>
            </td>
            <td>{{ t(`admin.materialUnits.${m.unit}`) }}</td>
            <template v-if="m.price">
              <td class="admin-num">
                {{ formatAdminMoney(m.price.economy) }}
              </td>
              <td class="admin-num">
                {{ formatAdminMoney(m.price.standard) }}
              </td>
              <td class="admin-num">
                {{ formatAdminMoney(m.price.premium) }}
              </td>
            </template>
            <td v-else colspan="3" class="admin-num">
              <span class="admin-badge" :class="{ 'admin-badge--warning': m.isActive && normCount.has(m.id) }">{{ t('admin.overview.noPrice') }}</span>
            </td>
            <td>
              <span class="admin-badge" :class="m.isActive ? 'admin-badge--success' : ''">
                {{ t(m.isActive ? 'admin.common.active' : 'admin.common.inactive') }}
              </span>
              <span v-if="normCount.get(m.id)" class="admin-sub">{{ t('admin.materials.inNorms', { count: normCount.get(m.id) }) }}</span>
            </td>
            <td class="admin-actions">
              <button type="button" class="btn btn-secondary btn-sm" @click="openPrice(m)">
                <UiIcon name="coins" :size="14" />
                {{ t('admin.common.price') }}
              </button>
              <button type="button" class="btn btn-ghost btn-sm" :aria-label="t('admin.common.edit')" @click="openForm(m)">
                <UiIcon name="edit" :size="14" />
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <AdminFormDialog
      :open="formOpen"
      :title="t(editing ? 'admin.materials.editTitle' : 'admin.materials.addTitle')"
      :saving="saving"
      :error="saveError"
      @submit="submitForm"
      @close="formOpen = false"
    >
      <label class="field">
        <span class="field__label">{{ t('admin.fields.name') }}</span>
        <input v-model="form.name" class="input" autocomplete="off">
        <span v-if="errors.name" class="field__error">{{ t(errors.name) }}</span>
      </label>
      <div class="admin-form__row">
        <label class="field">
          <span class="field__label">{{ t('admin.fields.code') }}</span>
          <input v-model="form.code" class="input" autocomplete="off" spellcheck="false" @input="codeTouched = true">
          <span v-if="errors.code" class="field__error">{{ t(errors.code) }}</span>
          <span v-else class="admin-form__hint">{{ t('admin.fields.codeHint') }}</span>
        </label>
        <label class="field">
          <span class="field__label">{{ t('admin.fields.unit') }}</span>
          <select v-model="form.unit" class="input">
            <option v-for="u in ADMIN_MATERIAL_UNITS" :key="u" :value="u">{{ t(`admin.materialUnits.${u}`) }}</option>
          </select>
        </label>
      </div>
      <label class="field">
        <span class="field__label">{{ t('admin.fields.materialCategory') }}</span>
        <input v-model="form.category" class="input" list="admin-material-categories" autocomplete="off">
        <datalist id="admin-material-categories">
          <option v-for="c in materialCategories" :key="c" :value="c" />
        </datalist>
        <span v-if="errors.category" class="field__error">{{ t(errors.category) }}</span>
      </label>
      <label class="field">
        <span class="field__label">{{ t('admin.fields.description') }}</span>
        <textarea v-model="form.description" class="input" rows="2" />
      </label>
      <label class="admin-check">
        <input v-model="form.isActive" type="checkbox">
        {{ t('admin.fields.isActive') }}
      </label>
      <p v-if="!editing" class="admin-form__hint">
        {{ t('admin.materials.priceAfterCreate') }}
      </p>
    </AdminFormDialog>

    <AdminPriceDialog
      :open="priceItem !== null"
      :title="t('admin.materials.priceTitle', { name: priceItem?.name ?? '' })"
      :unit-label="priceItem ? t(`admin.materialUnits.${priceItem.unit}`) : ''"
      :price="priceItem?.price ?? null"
      :saving="priceSaving"
      :error="priceError"
      @save="submitPrice"
      @close="priceItem = null"
    />
  </div>
</template>
