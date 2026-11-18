<script setup lang="ts">
// Первый экран конструктора: комнаты списком ("Кухня 3 × 4") вместо
// "внешних размеров здания" и рисования. План строится из списка сам
// (useBuilding().createFromRoomList), дальше — обычный редактор: двигать,
// дорисовывать, двери/окна, 3D. Рисование вручную — вторая кнопка (emit
// 'draw' → Builder.vue показывает прежнюю форму размеров здания).
import type { RoomType } from '~/types/building'
import {
  CEILING_MAX,
  CEILING_MIN,
  ROOM_LIST_TYPES,
  ROOM_SIDE_MAX,
  ROOM_SIDE_MIN,
  ROOM_TEMPLATE_COUNTS,
  validateRoomSide,
  type RoomTemplateCount,
} from '~/utils/roomList'

const emit = defineEmits<{ draw: [] }>()

const { t } = useI18n()
const route = useRoute()
const { createFromRoomList } = useBuilding()

// ?rooms=N — из быстрого калькулятора: человек уже выбрал "2 комнаты",
// список стартует с того же шаблона.
function templateFromQuery(): RoomTemplateCount {
  const n = Number(route.query.rooms)
  return (ROOM_TEMPLATE_COUNTS as readonly number[]).includes(n) ? n as RoomTemplateCount : 2
}

const { template, rows, ceilingHeight, isValid, totalArea, canAdd, applyTemplate, addRow, removeRow, updateRow, toBuildParams } = useRoomListForm({ template: templateFromQuery() })

function parseNumber(event: Event): number | null {
  const raw = (event.target as HTMLInputElement).value.replace(',', '.').trim()
  if (raw === '') return null
  const value = Number(raw)
  return Number.isFinite(value) ? value : null
}

function roomArea(width: number | null, length: number | null): string | null {
  if (validateRoomSide(width) !== null || validateRoomSide(length) !== null) return null
  return (Math.round(width! * length! * 10) / 10).toLocaleString('ru-RU')
}

function sideError(value: number | null): string | null {
  const error = validateRoomSide(value)
  if (error === null) return null
  return t(`builder.roomList.sideError.${error}`, { min: ROOM_SIDE_MIN, max: ROOM_SIDE_MAX })
}

const ceilingInvalid = computed(() => ceilingHeight.value === null || ceilingHeight.value < CEILING_MIN || ceilingHeight.value > CEILING_MAX)

function build() {
  const params = toBuildParams(type => t(`builder.roomTypes.${type}`))
  if (params) createFromRoomList(params)
}
</script>

<template>
  <div class="card room-list">
    <h2 class="text-h2">
      {{ t('builder.roomList.title') }}
    </h2>
    <p class="text-secondary room-list__hint">
      {{ t('builder.roomList.hint') }}
    </p>

    <fieldset class="room-list__templates">
      <legend class="field__label">
        {{ t('builder.roomList.templateLabel') }}
      </legend>
      <div class="room-list__segmented">
        <button
          v-for="n in ROOM_TEMPLATE_COUNTS"
          :key="n"
          type="button"
          class="room-list__segment"
          :class="{ 'room-list__segment--active': template === n }"
          :aria-pressed="template === n"
          @click="applyTemplate(n)"
        >
          {{ t('builder.roomList.templateRooms', { count: n === 4 ? '4+' : n }) }}
        </button>
      </div>
    </fieldset>

    <form class="room-list__form" novalidate @submit.prevent="build">
      <ul class="room-list__rows">
        <li v-for="(row, i) in rows" :key="row.key" class="room-list__row">
          <select
            :value="row.type"
            class="input room-list__type"
            :aria-label="t('builder.roomList.typeAriaLabel', { n: i + 1 })"
            @change="updateRow(row.key, { type: ($event.target as HTMLSelectElement).value as RoomType })"
          >
            <option v-for="value in ROOM_LIST_TYPES" :key="value" :value="value">
              {{ t(`builder.roomTypes.${value}`) }}
            </option>
          </select>

          <span class="room-list__size">
            <input
              :value="row.width ?? ''"
              type="number"
              inputmode="decimal"
              :min="ROOM_SIDE_MIN"
              :max="ROOM_SIDE_MAX"
              step="0.1"
              class="input room-list__side"
              :class="{ 'input--error': sideError(row.width) }"
              :aria-label="t('builder.roomList.widthAriaLabel', { n: i + 1 })"
              :aria-invalid="!!sideError(row.width)"
              :title="sideError(row.width) ?? undefined"
              @input="updateRow(row.key, { width: parseNumber($event) })"
            >
            <span class="room-list__times" aria-hidden="true">×</span>
            <input
              :value="row.length ?? ''"
              type="number"
              inputmode="decimal"
              :min="ROOM_SIDE_MIN"
              :max="ROOM_SIDE_MAX"
              step="0.1"
              class="input room-list__side"
              :class="{ 'input--error': sideError(row.length) }"
              :aria-label="t('builder.roomList.lengthAriaLabel', { n: i + 1 })"
              :aria-invalid="!!sideError(row.length)"
              :title="sideError(row.length) ?? undefined"
              @input="updateRow(row.key, { length: parseNumber($event) })"
            >
            <span class="room-list__unit">{{ t('builder.unit.m') }}</span>
          </span>

          <span class="room-list__area text-small">
            {{ roomArea(row.width, row.length) ? t('builder.roomList.areaValue', { area: roomArea(row.width, row.length) }) : '—' }}
          </span>

          <button
            type="button"
            class="room-list__remove"
            :disabled="rows.length <= 1"
            :aria-label="t('builder.roomList.removeAriaLabel', { n: i + 1 })"
            @click="removeRow(row.key)"
          >
            <UiIcon name="trash" :size="16" />
          </button>

          <p v-if="sideError(row.width) || sideError(row.length)" class="field__error room-list__row-error">
            {{ sideError(row.width) || sideError(row.length) }}
          </p>
        </li>
      </ul>

      <button v-if="canAdd" type="button" class="btn btn-ghost btn-sm room-list__add" @click="addRow()">
        <UiIcon name="plus" :size="16" />
        {{ t('builder.roomList.addRoom') }}
      </button>

      <label class="field room-list__ceiling">
        <span class="field__label">{{ t('builder.roomList.ceilingLabel') }}</span>
        <span class="field__unit-input">
          <input
            :value="ceilingHeight ?? ''"
            type="number"
            inputmode="decimal"
            :min="CEILING_MIN"
            :max="CEILING_MAX"
            step="0.1"
            class="input"
            :class="{ 'input--error': ceilingInvalid }"
            :aria-invalid="ceilingInvalid"
            @input="ceilingHeight = parseNumber($event)"
          >
          <span class="field__unit">{{ t('builder.unit.m') }}</span>
        </span>
        <span v-if="ceilingInvalid" class="field__error">
          {{ t('builder.roomList.ceilingError', { min: CEILING_MIN, max: CEILING_MAX }) }}
        </span>
      </label>

      <div class="room-list__footer">
        <p class="room-list__total">
          {{ t('builder.roomList.total', { area: totalArea.toLocaleString('ru-RU') }) }}
        </p>
        <button type="submit" class="btn btn-primary" :disabled="!isValid">
          {{ t('builder.roomList.build') }}
        </button>
      </div>
    </form>

    <p class="room-list__draw text-small">
      {{ t('builder.roomList.drawPrompt') }}
      <button type="button" class="room-list__draw-btn" @click="emit('draw')">
        {{ t('builder.roomList.drawAction') }}
      </button>
    </p>
  </div>
</template>

<style scoped>
.room-list {
  padding: var(--space-8);
  max-width: 620px;
  width: 100%;
}

.room-list__hint {
  margin: var(--space-2) 0 var(--space-6);
}

.room-list__templates {
  border: none;
  padding: 0;
  margin: 0 0 var(--space-5);
}

.room-list__templates .field__label {
  display: block;
  margin-bottom: var(--space-2);
}

.room-list__segmented {
  display: flex;
  padding: 3px;
  border-radius: var(--radius-input);
  background: var(--color-surface-subtle);
  gap: 3px;
}

.room-list__segment {
  flex: 1;
  min-height: 40px;
  padding: 0 var(--space-2);
  border: none;
  border-radius: calc(var(--radius-input) - 2px);
  background: transparent;
  font-family: var(--font-family);
  font-size: var(--font-body-size);
  font-weight: 500;
  color: var(--color-text-secondary);
  cursor: pointer;
  white-space: nowrap;
  transition: background var(--transition-fast), color var(--transition-fast), box-shadow var(--transition-fast);
}

.room-list__segment--active {
  background: var(--color-surface);
  color: var(--color-primary-hover);
  font-weight: 600;
  box-shadow: 0 1px 3px rgb(0 0 0 / 0.12);
}

.room-list__rows {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.room-list__row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto 64px 40px;
  align-items: center;
  gap: var(--space-3);
}

.room-list__size {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.room-list__side {
  width: 72px;
  text-align: center;
  padding: 0 var(--space-2);
}

.room-list__times,
.room-list__unit {
  color: var(--color-text-muted);
}

.room-list__area {
  color: var(--color-text-secondary);
  text-align: right;
  white-space: nowrap;
}

.room-list__remove {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border: none;
  border-radius: var(--radius-input);
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;
}

.room-list__remove:hover:not(:disabled) {
  background: var(--color-surface-subtle);
  color: var(--color-error);
}

.room-list__remove:disabled {
  opacity: 0.35;
  cursor: default;
}

.room-list__row-error {
  grid-column: 1 / -1;
  margin: 0;
}

.room-list__add {
  margin-top: var(--space-3);
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
}

.room-list__ceiling {
  margin-top: var(--space-5);
  max-width: 200px;
}

.room-list__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  margin-top: var(--space-6);
  padding-top: var(--space-5);
  border-top: 1px solid var(--color-border);
}

.room-list__total {
  margin: 0;
  font-weight: 600;
}

.room-list__draw {
  margin: var(--space-5) 0 0;
  color: var(--color-text-secondary);
}

.room-list__draw-btn {
  padding: 0;
  border: none;
  background: none;
  font: inherit;
  color: var(--color-primary);
  text-decoration: underline;
  cursor: pointer;
}

@media (max-width: 560px) {
  .room-list {
    padding: var(--space-5);
  }

  /* Тип комнаты — на всю ширину, под ним размеры, площадь и удаление. */
  .room-list__row {
    grid-template-columns: minmax(0, 1fr) 40px;
    padding-bottom: var(--space-3);
    border-bottom: 1px solid var(--color-border);
  }

  .room-list__type {
    grid-column: 1 / -1;
  }

  /* Площадь каждой комнаты на телефоне не помещается — итог есть внизу. */
  .room-list__area {
    display: none;
  }

  .room-list__side {
    width: 64px;
  }

  .room-list__footer {
    flex-direction: column;
    align-items: stretch;
  }
}
</style>
