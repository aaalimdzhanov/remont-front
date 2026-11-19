<script setup lang="ts">
// /admin/categories — категории видов работ (группировка каталога в
// Builder и на бирже). Не удаляются, только выключаются.
import type { AdminCategory } from '~/api/adminTypes'
import type { ApiError } from '~/api/types'
import { adminSlugify, validateAdminCategory, type AdminFieldErrors } from '~/utils/adminCatalog'

definePageMeta({ middleware: 'admin', layout: 'admin' })

const { t } = useI18n()
useHead({ title: computed(() => t('admin.nav.categories')) })

const { categories, workTypes, loading, loadError, loadCatalog, saveCategory } = useAdminCatalog()

const workTypeCount = computed(() => {
  const counts = new Map<string, number>()
  for (const w of workTypes.value) counts.set(w.categoryId, (counts.get(w.categoryId) ?? 0) + 1)
  return counts
})
const rows = computed(() => [...categories.value].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)))

const editing = ref<AdminCategory | null>(null)
const formOpen = ref(false)
const saving = ref(false)
const saveError = ref<ApiError | null>(null)
const errors = ref<AdminFieldErrors>({})
const slugTouched = ref(false)
const form = reactive({ name: '', slug: '', sortOrder: '0', isActive: true })

watch(() => form.name, (name) => {
  if (!editing.value && !slugTouched.value) form.slug = adminSlugify(name)
})

function openForm(item: AdminCategory | null) {
  editing.value = item
  form.name = item?.name ?? ''
  form.slug = item?.slug ?? ''
  form.sortOrder = String(item?.sortOrder ?? (Math.max(0, ...categories.value.map(c => c.sortOrder)) + 1))
  form.isActive = item?.isActive ?? true
  slugTouched.value = !!item
  errors.value = {}
  saveError.value = null
  formOpen.value = true
}

async function submitForm() {
  errors.value = validateAdminCategory(form)
  if (Object.keys(errors.value).length > 0) return
  saving.value = true
  saveError.value = await saveCategory(editing.value?.id ?? null, {
    name: form.name.trim(),
    slug: form.slug,
    sortOrder: Number(form.sortOrder),
    isActive: form.isActive,
  })
  saving.value = false
  if (!saveError.value) formOpen.value = false
}
</script>

<template>
  <div>
    <div class="admin-page__head">
      <div>
        <h1 class="text-h1 admin-page__title">
          {{ t('admin.nav.categories') }}
        </h1>
        <p class="admin-page__lead text-small">
          {{ t('admin.categories.lead') }}
        </p>
      </div>
      <button type="button" class="btn btn-primary" @click="openForm(null)">
        <UiIcon name="plus" :size="16" />
        {{ t('admin.categories.add') }}
      </button>
    </div>

    <div v-if="loadError" class="admin-state">
      <p>{{ loadError.message }}</p>
      <button type="button" class="btn btn-secondary" @click="loadCatalog(true)">
        {{ t('common.retry') }}
      </button>
    </div>
    <p v-else-if="loading && categories.length === 0" class="admin-state">
      {{ t('common.loading') }}
    </p>
    <p v-else-if="rows.length === 0" class="admin-state">
      {{ t('admin.common.empty') }}
    </p>

    <div v-else class="admin-table-wrap">
      <table class="admin-table">
        <thead>
          <tr>
            <th class="admin-num">
              №
            </th>
            <th>{{ t('admin.fields.name') }}</th>
            <th class="admin-num">
              {{ t('admin.nav.workTypes') }}
            </th>
            <th>{{ t('admin.fields.status') }}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in rows" :key="c.id" :class="{ 'admin-row--inactive': !c.isActive }">
            <td class="admin-num">
              {{ c.sortOrder }}
            </td>
            <td>
              {{ c.name }}
              <span class="admin-sub"><code class="admin-code">{{ c.slug }}</code></span>
            </td>
            <td class="admin-num">
              <NuxtLink :to="{ path: '/admin/work-types' }">
                {{ workTypeCount.get(c.id) ?? 0 }}
              </NuxtLink>
            </td>
            <td>
              <span class="admin-badge" :class="c.isActive ? 'admin-badge--success' : ''">
                {{ t(c.isActive ? 'admin.common.active' : 'admin.common.inactive') }}
              </span>
            </td>
            <td class="admin-actions">
              <button type="button" class="btn btn-ghost btn-sm" :aria-label="t('admin.common.edit')" @click="openForm(c)">
                <UiIcon name="edit" :size="14" />
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <AdminFormDialog
      :open="formOpen"
      :title="t(editing ? 'admin.categories.editTitle' : 'admin.categories.addTitle')"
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
      <label class="admin-check">
        <input v-model="form.isActive" type="checkbox">
        {{ t('admin.fields.isActive') }}
      </label>
    </AdminFormDialog>
  </div>
</template>
