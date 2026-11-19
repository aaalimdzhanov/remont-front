<script setup lang="ts">
// /admin/parameters — коэффициенты сметы: состояние объекта, тип объекта,
// разброс вилки цены по уровням отделки и нормы на 1 м² (стены, двери,
// окна — когда плана нет). Набор ключей фиксирован, меняются только
// значения; каждое сохраняется отдельно.
import type { ApiError } from '~/api/types'
import { ADMIN_PARAMETER_GROUPS, adminErrorText, adminParameterLabelKey, formatAdminDecimal, parseAdminDecimal } from '~/utils/adminCatalog'

definePageMeta({ middleware: 'admin', layout: 'admin' })

const { t } = useI18n()
useHead({ title: computed(() => t('admin.nav.parameters')) })

const { parameters, loading, loadError, loadCatalog, saveParameter } = useAdminCatalog()

const byKey = computed(() => new Map(parameters.value.map(p => [p.key, p])))
const drafts = reactive<Record<string, string>>({})
const rowErrors = reactive<Record<string, string>>({})
const savingKey = ref<string | null>(null)
const savedKey = ref<string | null>(null)

// Черновик поля = текущее значение, пока админ его не трогал.
watch(parameters, (list) => {
  for (const p of list) {
    if (drafts[p.key] === undefined || parseAdminDecimal(drafts[p.key]!) === p.value) drafts[p.key] = formatAdminDecimal(p.value)
  }
}, { immediate: true })

function isDirty(key: string): boolean {
  const p = byKey.value.get(key)
  return !!p && parseAdminDecimal(drafts[key] ?? '') !== p.value
}

function errorString(err: ApiError): string {
  const text = adminErrorText(err)
  return [text.key ? t(text.key) : '', text.detail].filter(Boolean).join(' ')
}

async function save(key: string) {
  const value = parseAdminDecimal(drafts[key] ?? '')
  if (value === null) {
    rowErrors[key] = t('admin.validation.decimal')
    return
  }
  delete rowErrors[key]
  savingKey.value = key
  const err = await saveParameter(key, value)
  savingKey.value = null
  if (err) {
    rowErrors[key] = errorString(err)
    return
  }
  drafts[key] = formatAdminDecimal(value)
  savedKey.value = key
  setTimeout(() => {
    if (savedKey.value === key) savedKey.value = null
  }, 2000)
}

function reset(key: string) {
  const p = byKey.value.get(key)
  if (p) drafts[key] = formatAdminDecimal(p.value)
  delete rowErrors[key]
}
</script>

<template>
  <div>
    <div class="admin-page__head">
      <div>
        <h1 class="text-h1 admin-page__title">
          {{ t('admin.nav.parameters') }}
        </h1>
        <p class="admin-page__lead text-small">
          {{ t('admin.parameters.lead') }}
        </p>
      </div>
    </div>

    <div v-if="loadError" class="admin-state">
      <p>{{ loadError.message }}</p>
      <button type="button" class="btn btn-secondary" @click="loadCatalog(true)">
        {{ t('common.retry') }}
      </button>
    </div>
    <p v-else-if="loading && parameters.length === 0" class="admin-state">
      {{ t('common.loading') }}
    </p>

    <div v-else class="admin-params">
      <section v-for="group in ADMIN_PARAMETER_GROUPS" :key="group.id" class="admin-params__group">
        <h2 class="text-h3 admin-params__title">
          {{ t(`admin.parameters.groups.${group.id}`) }}
        </h2>
        <p class="text-small text-secondary admin-params__hint">
          {{ t(`admin.parameters.groupHints.${group.id}`) }}
        </p>
        <form
          v-for="key in group.keys.filter(k => byKey.has(k))"
          :key="key"
          class="admin-params__row"
          @submit.prevent="save(key)"
        >
          <label :for="`param-${key}`" class="admin-params__label">
            {{ t(adminParameterLabelKey(key)) }}
            <span class="admin-sub"><code class="admin-code">{{ key }}</code><template v-if="byKey.get(key)!.description"> · {{ byKey.get(key)!.description }}</template></span>
          </label>
          <div class="admin-params__control">
            <input
              :id="`param-${key}`"
              v-model="drafts[key]"
              class="input admin-params__input"
              inputmode="decimal"
              autocomplete="off"
              :aria-invalid="!!rowErrors[key]"
            >
            <!-- Кнопки только у изменённого поля: 15 неактивных "Сохранить"
                 подряд — шум. -->
            <button v-if="isDirty(key) || savingKey === key" type="submit" class="btn btn-primary btn-sm" :disabled="savingKey === key">
              {{ savingKey === key ? t('common.saving') : t('common.save') }}
            </button>
            <button v-if="isDirty(key) && savingKey !== key" type="button" class="btn btn-ghost btn-sm" :aria-label="t('common.reset')" @click="reset(key)">
              <UiIcon name="undo" :size="14" />
            </button>
            <span v-if="savedKey === key" class="admin-badge admin-badge--success">{{ t('admin.parameters.saved') }}</span>
          </div>
          <p v-if="rowErrors[key]" class="field__error admin-params__error">
            {{ rowErrors[key] }}
          </p>
        </form>
      </section>
    </div>
  </div>
</template>

<style scoped>
.admin-params {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.admin-params__group {
  padding: var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
  background: var(--color-surface);
}

.admin-params__title {
  margin: 0;
}

.admin-params__hint {
  margin: var(--space-1) 0 var(--space-3);
}

.admin-params__row {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--space-2);
  padding: var(--space-2) 0;
  border-top: 1px solid var(--color-border);
}

.admin-params__label {
  font-size: var(--font-small-size);
  font-weight: 500;
}

.admin-params__control {
  min-height: 44px;
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.admin-params__input {
  width: 120px;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.admin-params__error {
  margin: 0;
  grid-column: 1 / -1;
}

@media (min-width: 720px) {
  .admin-params__row {
    grid-template-columns: 1fr auto;
    align-items: center;
  }
}
</style>
