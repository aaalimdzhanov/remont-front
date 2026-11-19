<script setup lang="ts">
// /admin/norms — нормы расхода (work_materials): сколько единиц материала
// уходит на единицу работы, плюс запас на отходы (0..1). В смете считаются
// только обязательные нормы (is_required).
import type { AdminNorm } from '~/api/adminTypes'
import type { ApiError } from '~/api/types'
import { adminErrorText, formatAdminDecimal, parseAdminDecimal, validateAdminNorm, type AdminFieldErrors } from '~/utils/adminCatalog'

definePageMeta({ middleware: 'admin', layout: 'admin' })

const { t } = useI18n()
useHead({ title: computed(() => t('admin.nav.norms')) })

const { norms, workTypes, materials, workTypeById, materialById, loading, loadError, loadCatalog, saveNorm, removeNorm } = useAdminCatalog()

const workTypeFilter = ref('')

const groups = computed(() => {
  const byWorkType = new Map<string, AdminNorm[]>()
  for (const n of norms.value) {
    if (workTypeFilter.value && n.workTypeId !== workTypeFilter.value) continue
    byWorkType.set(n.workTypeId, [...(byWorkType.get(n.workTypeId) ?? []), n])
  }
  return [...byWorkType.entries()]
    .map(([id, items]) => ({
      workType: workTypeById.value.get(id) ?? null,
      id,
      items: items.sort((a, b) => (materialById.value.get(a.materialId)?.name ?? '').localeCompare(materialById.value.get(b.materialId)?.name ?? '')),
    }))
    .sort((a, b) => (a.workType?.name ?? '').localeCompare(b.workType?.name ?? ''))
})

const sortedWorkTypes = computed(() => [...workTypes.value].sort((a, b) => a.name.localeCompare(b.name)))
const sortedMaterials = computed(() => [...materials.value].sort((a, b) => a.name.localeCompare(b.name)))

function wasteText(value: number): string {
  return `${formatAdminDecimal(value * 100)}%`
}

// ---- Форма ----
const editing = ref<AdminNorm | null>(null)
const formOpen = ref(false)
const saving = ref(false)
const saveError = ref<ApiError | null>(null)
const errors = ref<AdminFieldErrors>({})
const form = reactive({ workTypeId: '', materialId: '', consumption: '', wasteFactor: '0', isRequired: true })

const formWorkType = computed(() => workTypeById.value.get(form.workTypeId) ?? null)
const formMaterial = computed(() => materialById.value.get(form.materialId) ?? null)

function openForm(item: AdminNorm | null) {
  editing.value = item
  form.workTypeId = item?.workTypeId ?? workTypeFilter.value
  form.materialId = item?.materialId ?? ''
  form.consumption = item ? formatAdminDecimal(item.consumption) : ''
  form.wasteFactor = item ? formatAdminDecimal(item.wasteFactor) : '0,1'
  form.isRequired = item?.isRequired ?? true
  errors.value = {}
  saveError.value = null
  formOpen.value = true
}

async function submitForm() {
  errors.value = validateAdminNorm(form)
  if (Object.keys(errors.value).length > 0) return
  saving.value = true
  saveError.value = await saveNorm(editing.value?.id ?? null, {
    workTypeId: form.workTypeId,
    materialId: form.materialId,
    consumption: parseAdminDecimal(form.consumption)!,
    wasteFactor: parseAdminDecimal(form.wasteFactor)!,
    isRequired: form.isRequired,
  })
  saving.value = false
  if (!saveError.value) formOpen.value = false
}

// ---- Удаление ----
const deleting = ref<AdminNorm | null>(null)
const deleteBusy = ref(false)
const deleteError = ref<string | null>(null)

async function confirmDelete() {
  if (!deleting.value) return
  deleteBusy.value = true
  const err = await removeNorm(deleting.value.id)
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
          {{ t('admin.nav.norms') }}
        </h1>
        <p class="admin-page__lead text-small">
          {{ t('admin.norms.lead') }}
        </p>
      </div>
      <button type="button" class="btn btn-primary" :disabled="workTypes.length === 0 || materials.length === 0" @click="openForm(null)">
        <UiIcon name="plus" :size="16" />
        {{ t('admin.norms.add') }}
      </button>
    </div>

    <div class="admin-toolbar">
      <select v-model="workTypeFilter" class="input">
        <option value="">
          {{ t('admin.norms.allWorkTypes') }}
        </option>
        <option v-for="w in sortedWorkTypes" :key="w.id" :value="w.id">
          {{ w.name }}
        </option>
      </select>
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
    <p v-else-if="loading && norms.length === 0" class="admin-state">
      {{ t('common.loading') }}
    </p>
    <p v-else-if="groups.length === 0" class="admin-state">
      {{ t('admin.common.empty') }}
    </p>

    <div v-else class="admin-table-wrap">
      <table class="admin-table">
        <thead>
          <tr>
            <th>{{ t('admin.fields.material') }}</th>
            <th class="admin-num">
              {{ t('admin.fields.consumption') }}
            </th>
            <th class="admin-num">
              {{ t('admin.fields.wasteFactor') }}
            </th>
            <th>{{ t('admin.fields.isRequired') }}</th>
            <th />
          </tr>
        </thead>
        <tbody v-for="g in groups" :key="g.id">
          <tr class="admin-group-row">
            <td colspan="5">
              {{ g.workType?.name ?? g.id }}
              <span v-if="g.workType" class="admin-sub">{{ t('admin.norms.perUnit', { unit: t(`admin.units.${g.workType.unit}`) }) }}</span>
            </td>
          </tr>
          <tr v-for="n in g.items" :key="n.id" :class="{ 'admin-row--inactive': !n.isRequired }">
            <td>
              {{ materialById.get(n.materialId)?.name ?? n.materialId }}
              <span v-if="materialById.get(n.materialId) && !materialById.get(n.materialId)!.isActive" class="admin-sub">{{ t('admin.common.inactive') }}</span>
            </td>
            <td class="admin-num">
              {{ formatAdminDecimal(n.consumption) }}
              {{ materialById.get(n.materialId) ? t(`admin.materialUnits.${materialById.get(n.materialId)!.unit}`) : '' }}
            </td>
            <td class="admin-num">
              {{ wasteText(n.wasteFactor) }}
            </td>
            <td>
              <span class="admin-badge" :class="n.isRequired ? 'admin-badge--success' : ''">
                {{ t(n.isRequired ? 'admin.norms.required' : 'admin.norms.optional') }}
              </span>
            </td>
            <td class="admin-actions">
              <button type="button" class="btn btn-ghost btn-sm" :aria-label="t('admin.common.edit')" @click="openForm(n)">
                <UiIcon name="edit" :size="14" />
              </button>
              <button type="button" class="btn btn-ghost btn-sm" :aria-label="t('common.delete')" @click="deleting = n; deleteError = null">
                <UiIcon name="trash" :size="14" />
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <AdminFormDialog
      :open="formOpen"
      :title="t(editing ? 'admin.norms.editTitle' : 'admin.norms.addTitle')"
      :saving="saving"
      :error="saveError"
      @submit="submitForm"
      @close="formOpen = false"
    >
      <label class="field">
        <span class="field__label">{{ t('admin.fields.workType') }}</span>
        <select v-model="form.workTypeId" class="input">
          <option value="" disabled>
            {{ t('admin.common.choose') }}
          </option>
          <option v-for="w in sortedWorkTypes" :key="w.id" :value="w.id">
            {{ w.name }} ({{ t(`admin.units.${w.unit}`) }})
          </option>
        </select>
        <span v-if="errors.workTypeId" class="field__error">{{ t(errors.workTypeId) }}</span>
      </label>
      <label class="field">
        <span class="field__label">{{ t('admin.fields.material') }}</span>
        <select v-model="form.materialId" class="input">
          <option value="" disabled>
            {{ t('admin.common.choose') }}
          </option>
          <option v-for="m in sortedMaterials" :key="m.id" :value="m.id">
            {{ m.name }} ({{ t(`admin.materialUnits.${m.unit}`) }})
          </option>
        </select>
        <span v-if="errors.materialId" class="field__error">{{ t(errors.materialId) }}</span>
      </label>
      <div class="admin-form__row">
        <label class="field">
          <span class="field__label">{{ t('admin.fields.consumption') }}</span>
          <input v-model="form.consumption" class="input" inputmode="decimal" autocomplete="off">
          <span v-if="errors.consumption" class="field__error">{{ t(errors.consumption) }}</span>
          <span v-else-if="formWorkType && formMaterial" class="admin-form__hint">
            {{ t('admin.norms.consumptionHint', { material: t(`admin.materialUnits.${formMaterial.unit}`), work: t(`admin.units.${formWorkType.unit}`) }) }}
          </span>
        </label>
        <label class="field">
          <span class="field__label">{{ t('admin.fields.wasteFactor') }}</span>
          <input v-model="form.wasteFactor" class="input" inputmode="decimal" autocomplete="off">
          <span v-if="errors.wasteFactor" class="field__error">{{ t(errors.wasteFactor) }}</span>
          <span v-else class="admin-form__hint">{{ t('admin.norms.wasteHint') }}</span>
        </label>
      </div>
      <label class="admin-check">
        <input v-model="form.isRequired" type="checkbox">
        {{ t('admin.norms.requiredLabel') }}
      </label>
    </AdminFormDialog>

    <UiConfirmDialog
      :open="deleting !== null"
      :title="t('admin.norms.deleteTitle')"
      :message="t('admin.norms.deleteMessage', { material: deleting ? (materialById.get(deleting.materialId)?.name ?? '') : '', work: deleting ? (workTypeById.get(deleting.workTypeId)?.name ?? '') : '' })"
      :confirm-text="t('common.delete')"
      danger
      :confirm-disabled="deleteBusy"
      @confirm="confirmDelete"
      @cancel="deleting = null"
    />
  </div>
</template>
