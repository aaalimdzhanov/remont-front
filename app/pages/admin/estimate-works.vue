<script setup lang="ts">
// /admin/estimate-works — состав сметы: из каких видов работ каталога
// складывается каждая работа анкеты (стены, пол, потолок…). Для ручных
// видов работ объём = площадь × quantity_per_m2; автоматические берут объём
// из замеров. Один вид работ — не больше чем в одной работе анкеты.
import type { AdminEstimateWork, AdminSurveyWork } from '~/api/adminTypes'
import type { ApiError } from '~/api/types'
import {
  ADMIN_SURVEY_WORKS,
  adminErrorText,
  formatAdminDecimal,
  parseAdminDecimal,
  validateAdminEstimateWork,
  type AdminFieldErrors,
} from '~/utils/adminCatalog'

definePageMeta({ middleware: 'admin', layout: 'admin' })

const { t } = useI18n()
useHead({ title: computed(() => t('admin.nav.estimateWorks')) })

const { estimateWorks, workTypes, workTypeById, norms, loading, loadError, loadCatalog, saveEstimateWork, removeEstimateWork } = useAdminCatalog()

const groups = computed(() => ADMIN_SURVEY_WORKS.map(survey => ({
  survey,
  items: estimateWorks.value
    .filter(e => e.surveyWork === survey)
    .sort((a, b) => (workTypeById.value.get(a.workTypeId)?.sortOrder ?? 0) - (workTypeById.value.get(b.workTypeId)?.sortOrder ?? 0)),
})))

const normCount = computed(() => {
  const counts = new Map<string, number>()
  for (const n of norms.value) if (n.isRequired) counts.set(n.workTypeId, (counts.get(n.workTypeId) ?? 0) + 1)
  return counts
})

// ---- Форма ----
const editing = ref<AdminEstimateWork | null>(null)
const formOpen = ref(false)
const saving = ref(false)
const saveError = ref<ApiError | null>(null)
const errors = ref<AdminFieldErrors>({})
const form = reactive({ surveyWork: 'walls' as AdminSurveyWork, workTypeId: '', quantityPerM2: '', requiresMaterials: true })

const formWorkType = computed(() => workTypeById.value.get(form.workTypeId) ?? null)
// Вид работ, уже закреплённый за другой работой анкеты, выбрать нельзя
// (backend: estimate_work_already_exists).
const availableWorkTypes = computed(() => {
  const taken = new Set(estimateWorks.value.filter(e => e.id !== editing.value?.id).map(e => e.workTypeId))
  return workTypes.value.filter(w => !taken.has(w.id) && (w.isActive || w.id === form.workTypeId))
    .sort((a, b) => a.name.localeCompare(b.name))
})

function openForm(item: AdminEstimateWork | null, survey: AdminSurveyWork = 'walls') {
  editing.value = item
  form.surveyWork = item?.surveyWork ?? survey
  form.workTypeId = item?.workTypeId ?? ''
  form.quantityPerM2 = item?.quantityPerM2 != null ? formatAdminDecimal(item.quantityPerM2) : ''
  form.requiresMaterials = item?.requiresMaterials ?? true
  errors.value = {}
  saveError.value = null
  formOpen.value = true
}

async function submitForm() {
  errors.value = validateAdminEstimateWork(form, formWorkType.value?.quantityMode ?? null)
  if (Object.keys(errors.value).length > 0) return
  saving.value = true
  saveError.value = await saveEstimateWork(editing.value?.id ?? null, {
    surveyWork: form.surveyWork,
    workTypeId: form.workTypeId,
    quantityPerM2: formWorkType.value?.quantityMode === 'manual' ? parseAdminDecimal(form.quantityPerM2) : null,
    requiresMaterials: form.requiresMaterials,
  })
  saving.value = false
  if (!saveError.value) formOpen.value = false
}

// ---- Удаление ----
const deleting = ref<AdminEstimateWork | null>(null)
const deleteBusy = ref(false)
const deleteError = ref<string | null>(null)

async function confirmDelete() {
  if (!deleting.value) return
  deleteBusy.value = true
  const err = await removeEstimateWork(deleting.value.id)
  deleteBusy.value = false
  if (err) {
    const text = adminErrorText(err)
    deleteError.value = [text.key ? t(text.key) : '', text.detail].filter(Boolean).join(' ')
  }
  deleting.value = null
}
</script>

<template>
  <div>
    <div class="admin-page__head">
      <div>
        <h1 class="text-h1 admin-page__title">
          {{ t('admin.nav.estimateWorks') }}
        </h1>
        <p class="admin-page__lead text-small">
          {{ t('admin.estimateWorks.lead') }}
        </p>
      </div>
    </div>

    <p v-if="deleteError" class="admin-banner admin-banner--error text-small" role="alert">
      {{ deleteError }}
    </p>

    <div v-if="loadError" class="admin-state">
      <p>{{ loadError.message }}</p>
      <button type="button" class="btn btn-secondary" @click="loadCatalog(true)">
        {{ t('common.retry') }}
      </button>
    </div>
    <p v-else-if="loading && estimateWorks.length === 0" class="admin-state">
      {{ t('common.loading') }}
    </p>

    <div v-else class="admin-table-wrap">
      <table class="admin-table">
        <thead>
          <tr>
            <th>{{ t('admin.fields.workType') }}</th>
            <th>{{ t('admin.fields.quantity') }}</th>
            <th>{{ t('admin.fields.materials') }}</th>
            <th />
          </tr>
        </thead>
        <tbody v-for="g in groups" :key="g.survey">
          <tr class="admin-group-row">
            <td colspan="3">
              {{ t(`admin.survey.${g.survey}`) }}
              <span v-if="g.items.length === 0" class="admin-badge admin-badge--warning">{{ t('admin.overview.noWorkTypes') }}</span>
            </td>
            <td class="admin-actions">
              <button type="button" class="btn btn-ghost btn-sm" @click="openForm(null, g.survey)">
                <UiIcon name="plus" :size="14" />
                {{ t('admin.estimateWorks.add') }}
              </button>
            </td>
          </tr>
          <tr v-for="e in g.items" :key="e.id" :class="{ 'admin-row--inactive': workTypeById.get(e.workTypeId)?.isActive === false }">
            <td>
              {{ workTypeById.get(e.workTypeId)?.name ?? e.workTypeId }}
              <span v-if="workTypeById.get(e.workTypeId)" class="admin-sub">
                {{ t(`admin.sources.${workTypeById.get(e.workTypeId)!.measurementSource}`) }}
                <template v-if="!workTypeById.get(e.workTypeId)!.price"> · {{ t('admin.overview.noPrice') }}</template>
              </span>
            </td>
            <td>
              <template v-if="e.quantityPerM2 !== null && workTypeById.get(e.workTypeId)">
                {{ t('admin.estimateWorks.perM2', { value: formatAdminDecimal(e.quantityPerM2), unit: t(`admin.units.${workTypeById.get(e.workTypeId)!.unit}`) }) }}
              </template>
              <template v-else>
                {{ t('admin.estimateWorks.fromPlan') }}
              </template>
            </td>
            <td>
              <span v-if="e.requiresMaterials" class="admin-badge" :class="normCount.get(e.workTypeId) ? 'admin-badge--success' : 'admin-badge--warning'">
                {{ t('admin.estimateWorks.normsCount', { count: normCount.get(e.workTypeId) ?? 0 }) }}
              </span>
              <span v-else class="admin-badge">{{ t('admin.estimateWorks.laborOnly') }}</span>
            </td>
            <td class="admin-actions">
              <button type="button" class="btn btn-ghost btn-sm" :aria-label="t('admin.common.edit')" @click="openForm(e)">
                <UiIcon name="edit" :size="14" />
              </button>
              <button type="button" class="btn btn-ghost btn-sm" :aria-label="t('common.delete')" @click="deleting = e; deleteError = null">
                <UiIcon name="trash" :size="14" />
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <AdminFormDialog
      :open="formOpen"
      :title="t(editing ? 'admin.estimateWorks.editTitle' : 'admin.estimateWorks.addTitle')"
      :saving="saving"
      :error="saveError"
      @submit="submitForm"
      @close="formOpen = false"
    >
      <label class="field">
        <span class="field__label">{{ t('admin.fields.surveyWork') }}</span>
        <select v-model="form.surveyWork" class="input">
          <option v-for="s in ADMIN_SURVEY_WORKS" :key="s" :value="s">{{ t(`admin.survey.${s}`) }}</option>
        </select>
      </label>
      <label class="field">
        <span class="field__label">{{ t('admin.fields.workType') }}</span>
        <select v-model="form.workTypeId" class="input">
          <option value="" disabled>
            {{ t('admin.common.choose') }}
          </option>
          <option v-for="w in availableWorkTypes" :key="w.id" :value="w.id">
            {{ w.name }} — {{ t(`admin.modes.${w.quantityMode}`) }}
          </option>
        </select>
        <span v-if="errors.workTypeId" class="field__error">{{ t(errors.workTypeId) }}</span>
      </label>
      <label v-if="formWorkType?.quantityMode === 'manual'" class="field">
        <span class="field__label">{{ t('admin.fields.quantityPerM2') }}</span>
        <input v-model="form.quantityPerM2" class="input" inputmode="decimal" autocomplete="off">
        <span v-if="errors.quantityPerM2" class="field__error">{{ t(errors.quantityPerM2) }}</span>
        <span v-else class="admin-form__hint">{{ t('admin.estimateWorks.quantityHint', { unit: t(`admin.units.${formWorkType.unit}`) }) }}</span>
      </label>
      <p v-else-if="formWorkType" class="admin-form__hint">
        {{ t('admin.estimateWorks.automaticHint', { source: t(`admin.sources.${formWorkType.measurementSource}`) }) }}
      </p>
      <label class="admin-check">
        <input v-model="form.requiresMaterials" type="checkbox">
        {{ t('admin.estimateWorks.requiresMaterials') }}
      </label>
    </AdminFormDialog>

    <UiConfirmDialog
      :open="deleting !== null"
      :title="t('admin.estimateWorks.deleteTitle')"
      :message="t('admin.estimateWorks.deleteMessage', { work: deleting ? (workTypeById.get(deleting.workTypeId)?.name ?? '') : '' })"
      :confirm-text="t('common.delete')"
      danger
      :confirm-disabled="deleteBusy"
      @confirm="confirmDelete"
      @cancel="deleting = null"
    />
  </div>
</template>
