<script setup lang="ts">
// Город в шапке главной (/marketplace) — общий для вкладок «Заявки» и
// «Мастера» (см. composables/useMarketplaceCity.ts). Внешне — пара к
// AppLangSwitch (та же кнопка и выпадающая панель), стоит перед ним.
//
// На телефонах (<480px) кнопка — одна иконка (оранжевая, если город
// выбран): с подписью шапка не помещается в строку. Выбранный город на
// странице всё равно виден — в строке "Найдено N заявок" и над мастерами.
import { LOCATION_CITIES, locationDisplayName } from '~/utils/location'

const { t, locale } = useI18n()
const { city, setCity, restore } = useMarketplaceCity()
// Город из cookie — сразу, в setup: шапка рисуется раньше страницы, и на
// сервере (SSR) подпись должна уже быть верной.
restore()

const open = ref(false)
const rootEl = ref<HTMLElement | null>(null)

const label = computed(() => (city.value ? locationDisplayName(city.value, locale.value) : t('marketplace.allCities')))

function toggle() {
  open.value = !open.value
}

function close() {
  open.value = false
}

function select(value: string | null) {
  setCity(value)
  close()
}

function onDocumentClick(event: MouseEvent) {
  if (open.value && rootEl.value && !rootEl.value.contains(event.target as Node)) close()
}

function onDocumentKeydown(event: KeyboardEvent) {
  if (open.value && event.key === 'Escape') close()
}

onMounted(() => {
  document.addEventListener('click', onDocumentClick)
  document.addEventListener('keydown', onDocumentKeydown)
})
onUnmounted(() => {
  document.removeEventListener('click', onDocumentClick)
  document.removeEventListener('keydown', onDocumentKeydown)
})
</script>

<template>
  <div ref="rootEl" class="location-switch">
    <button
      type="button"
      class="location-switch__trigger"
      :class="{ 'location-switch__trigger--set': city }"
      aria-haspopup="listbox"
      :aria-expanded="open"
      :aria-label="`${t('marketplace.locationFilterLabel')}: ${label}`"
      :title="label"
      @click="toggle"
    >
      <UiIcon name="pin" :size="16" class="location-switch__pin" />
      <span class="location-switch__label">{{ label }}</span>
      <UiIcon name="chevron-left" :size="14" class="location-switch__chevron" :class="{ 'location-switch__chevron--open': open }" />
    </button>

    <div v-if="open" class="location-switch__panel" role="listbox" :aria-label="t('marketplace.locationFilterLabel')">
      <button
        type="button"
        class="location-switch__option"
        :class="{ 'location-switch__option--active': !city }"
        role="option"
        :aria-selected="!city"
        @click="select(null)"
      >
        <span class="location-switch__option-name">{{ t('marketplace.allCities') }}</span>
        <UiIcon v-if="!city" name="check" :size="15" class="location-switch__option-check" />
      </button>
      <button
        v-for="c in LOCATION_CITIES"
        :key="c"
        type="button"
        class="location-switch__option"
        :class="{ 'location-switch__option--active': city === c }"
        role="option"
        :aria-selected="city === c"
        @click="select(c)"
      >
        <span class="location-switch__option-name">{{ locationDisplayName(c, locale) }}</span>
        <UiIcon v-if="city === c" name="check" :size="15" class="location-switch__option-check" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.location-switch {
  position: relative;
  flex-shrink: 1;
  min-width: 0;
}

.location-switch__trigger {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  max-width: 100%;
  height: 40px;
  padding: 0 var(--space-2) 0 var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-button);
  background: var(--color-surface);
  font-family: var(--font-family);
  font-size: var(--font-small-size);
  font-weight: 600;
  color: var(--color-text);
  cursor: pointer;
}

.location-switch__trigger:hover {
  background: var(--color-surface-subtle);
  border-color: var(--color-border-strong);
}

.location-switch__pin {
  flex-shrink: 0;
  color: var(--color-text-secondary);
}

.location-switch__trigger--set .location-switch__pin {
  color: var(--color-primary);
}

.location-switch__label {
  min-width: 0;
  max-width: 160px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.location-switch__chevron {
  flex-shrink: 0;
  color: var(--color-text-muted);
  transform: rotate(-90deg);
  transition: transform var(--transition-fast);
}

.location-switch__chevron--open {
  transform: rotate(90deg);
}

.location-switch__panel {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 20;
  width: 220px;
  max-height: min(420px, 70vh);
  overflow-y: auto;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
  box-shadow: var(--shadow-modal);
  padding: var(--space-2);
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.location-switch__option {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  width: 100%;
  min-height: 44px;
  padding: var(--space-2) var(--space-3);
  border: none;
  border-radius: var(--radius-input);
  background: none;
  font-family: var(--font-family);
  text-align: left;
  cursor: pointer;
}

.location-switch__option:hover {
  background: var(--color-surface-subtle);
}

.location-switch__option--active {
  background: var(--color-primary-subtle);
}

.location-switch__option-name {
  flex: 1;
  min-width: 0;
  font-size: var(--font-body-size);
  color: var(--color-text);
}

.location-switch__option--active .location-switch__option-name,
.location-switch__option-check {
  color: var(--color-primary);
}

@media (max-width: 479px) {
  .location-switch__trigger {
    width: 40px;
    padding: 0;
    justify-content: center;
  }

  .location-switch__label,
  .location-switch__chevron {
    display: none;
  }
}

@media (min-width: 480px) and (max-width: 639px) {
  .location-switch__label {
    max-width: 96px;
  }
}
</style>
