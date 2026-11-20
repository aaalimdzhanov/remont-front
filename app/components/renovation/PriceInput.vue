<script setup lang="ts">
// Поле цены за единицу в разбивке сметы: правится как обычный текст,
// применяется по Enter или при уходе с поля (не на каждый символ — иначе
// смета пересчитывалась бы на "2", "25", "250"…). Escape — вернуть как было.
import { formatSum, parseOverridePrice } from '~/utils/priceOverrides'

const props = defineProps<{ value: number, overridden: boolean, label: string }>()
const emit = defineEmits<{ commit: [price: number] }>()
const { locale } = useI18n()

const draft = ref('')
const invalid = ref(false)
const focused = ref(false)

watch(() => props.value, (v) => {
  if (!focused.value) draft.value = formatSum(v, locale.value)
}, { immediate: true })

function commit() {
  const price = parseOverridePrice(draft.value)
  if (price === null) {
    invalid.value = true
    return
  }
  invalid.value = false
  if (price !== props.value) emit('commit', price)
  draft.value = formatSum(price, locale.value)
}

function revert(event: KeyboardEvent) {
  draft.value = formatSum(props.value, locale.value)
  invalid.value = false
  ;(event.target as HTMLInputElement).blur()
}

function onBlur() {
  focused.value = false
  if (invalid.value || parseOverridePrice(draft.value) === null) {
    draft.value = formatSum(props.value, locale.value)
    invalid.value = false
    return
  }
  commit()
}
</script>

<template>
  <input
    v-model="draft"
    class="price-input"
    :class="{ 'price-input--overridden': overridden, 'price-input--invalid': invalid }"
    inputmode="numeric"
    autocomplete="off"
    :aria-label="label"
    :aria-invalid="invalid"
    @focus="focused = true"
    @keydown.enter.prevent="commit"
    @keydown.esc="revert"
    @blur="onBlur"
  >
</template>

<style scoped>
.price-input {
  width: 96px;
  min-height: 32px;
  padding: 2px var(--space-2);
  border: 1px solid var(--color-border);
  border-radius: calc(var(--radius-input) - 2px);
  background: var(--color-surface);
  font: inherit;
  font-size: var(--font-small-size);
  font-variant-numeric: tabular-nums;
  text-align: right;
  color: var(--color-text);
}

.price-input:focus {
  outline: none;
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px var(--color-primary-subtle);
}

.price-input--overridden {
  border-color: var(--color-primary);
  background: var(--color-primary-subtle);
  font-weight: 600;
}

.price-input--invalid {
  border-color: var(--color-error);
}
</style>
