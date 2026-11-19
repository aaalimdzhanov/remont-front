<script setup lang="ts">
// Цена за единицу по трём уровням отделки (эконом/стандарт/премиум), целые
// сумы. Общая для цены работы и цены материала.
import type { AdminPrice } from '~/api/adminTypes'
import type { ApiError } from '~/api/types'
import { formatAdminMoney, isAdminPriceOrdered, parseAdminMoney, validateAdminPrice, type AdminFieldErrors } from '~/utils/adminCatalog'

const props = defineProps<{
  open: boolean
  title: string
  unitLabel: string
  price: AdminPrice | null
  saving?: boolean
  error?: ApiError | null
}>()
const emit = defineEmits<{ save: [price: AdminPrice], close: [] }>()
const { t } = useI18n()

const LEVELS = [
  { key: 'economy', label: 'renovationEstimate.finishLevelEconomy' },
  { key: 'standard', label: 'renovationEstimate.finishLevelStandard' },
  { key: 'premium', label: 'renovationEstimate.finishLevelPremium' },
] as const

const form = reactive({ economy: '', standard: '', premium: '' })
const errors = ref<AdminFieldErrors>({})

watch(() => props.open, (open) => {
  if (!open) return
  form.economy = props.price ? formatAdminMoney(props.price.economy) : ''
  form.standard = props.price ? formatAdminMoney(props.price.standard) : ''
  form.premium = props.price ? formatAdminMoney(props.price.premium) : ''
  errors.value = {}
}, { immediate: true })

const parsed = computed(() => {
  const economy = parseAdminMoney(form.economy)
  const standard = parseAdminMoney(form.standard)
  const premium = parseAdminMoney(form.premium)
  return economy && standard && premium ? { economy, standard, premium } : null
})
const unordered = computed(() => parsed.value !== null && !isAdminPriceOrdered(parsed.value))

function submit() {
  errors.value = validateAdminPrice(form)
  if (parsed.value && Object.keys(errors.value).length === 0) emit('save', parsed.value)
}
</script>

<template>
  <AdminFormDialog :open="open" :title="title" :saving="saving" :error="error" @submit="submit" @close="emit('close')">
    <p class="text-small text-secondary" style="margin: 0">
      {{ t('admin.price.lead', { unit: unitLabel }) }}
    </p>
    <div class="admin-form__row admin-form__row--3">
      <label v-for="level in LEVELS" :key="level.key" class="field">
        <span class="field__label">{{ t(level.label) }}</span>
        <input
          v-model="form[level.key]"
          class="input admin-price__input"
          inputmode="numeric"
          autocomplete="off"
          :aria-invalid="!!errors[level.key]"
        >
        <span v-if="errors[level.key]" class="field__error">{{ t(errors[level.key]!) }}</span>
      </label>
    </div>
    <p v-if="unordered" class="admin-form__hint">
      {{ t('admin.price.unorderedHint') }}
    </p>
  </AdminFormDialog>
</template>

<style scoped>
.admin-price__input {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
</style>
