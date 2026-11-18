<script setup lang="ts">
// Панель "Комнаты" в редакторе: тот же список "Кухня 3 × 4", что и на
// стартовом экране (RoomListSetup.vue), но поверх уже существующего плана —
// и построенного из списка, и нарисованного вручную. Источник истины —
// Building JSON: строки — производная от building.rooms, правки идут через
// мутаторы useBuilding (resizeRoomInPlan сдвигает соседей, addRoomToPlan
// ставит новую комнату справа от плана).
import type { Room, RoomType } from '~/types/building'
import { nextRoomName, ROOM_LIST_TYPES, validateRoomSide } from '~/utils/roomList'

const {
  document: buildingDocument,
  selectedRoomId,
  selectRoom,
  resizeRoomInPlan,
  addRoomToPlan,
  removeRoom,
  isRoomIntersecting,
  addAutoOpenings,
  missingAutoOpeningsCount,
} = useBuilding()
const { t } = useI18n()

const rooms = computed(() => buildingDocument.value.building.rooms.filter(
  (r): r is Room & { geometry: { type: 'rectangle' } } => r.geometry.type === 'rectangle',
))

const totalArea = computed(() => {
  const sum = rooms.value.reduce((s, r) => s + r.geometry.width * r.geometry.length, 0)
  return (Math.round(sum * 10) / 10).toLocaleString('ru-RU')
})

function formatArea(room: Room) {
  if (room.geometry.type !== 'rectangle') return ''
  return (Math.round(room.geometry.width * room.geometry.length * 10) / 10).toLocaleString('ru-RU')
}

// Применяется по change (blur/Enter), а не по input: пересчёт с
// перестановкой соседей на каждую цифру ("3" → "3,5") дёргал бы план.
// Невалидное значение не применяется — поле возвращается к текущему размеру.
function applySide(room: Room, side: 'width' | 'length', event: Event) {
  if (room.geometry.type !== 'rectangle') return
  const input = event.target as HTMLInputElement
  const raw = input.value.replace(',', '.').trim()
  const value = raw === '' ? null : Number(raw)
  if (validateRoomSide(value) !== null) {
    input.value = String(room.geometry[side])
    return
  }
  const width = side === 'width' ? value! : room.geometry.width
  const length = side === 'length' ? value! : room.geometry.length
  resizeRoomInPlan(room.id, width, length)
  // Привязка к сетке 0.1 м могла поменять число — показываем фактическое.
  input.value = String(room.geometry[side])
}

function addRoom(event: Event) {
  const select = event.target as HTMLSelectElement
  const type = select.value as RoomType
  select.value = ''
  if (!type) return
  const label = t(`builder.roomTypes.${type}`)
  addRoomToPlan({ name: nextRoomName(rooms.value.map(r => r.name), label), type, width: 3, length: 3 })
}
</script>

<template>
  <section class="room-panel panel" :aria-label="t('builder.roomPanel.title')">
    <header class="room-panel__header">
      <h3 class="room-panel__title">
        {{ t('builder.roomPanel.title') }}
        <span class="room-panel__count">{{ rooms.length }}</span>
      </h3>
      <span class="text-small room-panel__total">{{ t('builder.roomList.total', { area: totalArea }) }}</span>
    </header>

    <p v-if="rooms.length === 0" class="text-small room-panel__empty">
      {{ t('builder.roomPanel.empty') }}
    </p>

    <ul v-else class="room-panel__rows">
      <li
        v-for="room in rooms"
        :key="room.id"
        class="room-panel__row"
        :class="{ 'room-panel__row--selected': selectedRoomId === room.id }"
      >
        <div class="room-panel__line">
          <button
            type="button"
            class="room-panel__name"
            :aria-pressed="selectedRoomId === room.id"
            :title="t('builder.roomPanel.selectAriaLabel', { name: room.name })"
            @click="selectRoom(room.id)"
          >
            <UiIcon v-if="isRoomIntersecting(room.id)" name="alert" :size="14" class="room-panel__alert" />
            <span class="room-panel__name-text">{{ room.name }}</span>
          </button>
          <span class="text-small room-panel__area">{{ t('builder.roomList.areaValue', { area: formatArea(room) }) }}</span>
          <button
            type="button"
            class="room-panel__remove"
            :aria-label="t('builder.roomPanel.removeAriaLabel', { name: room.name })"
            @click="removeRoom(room.id)"
          >
            <UiIcon name="trash" :size="14" />
          </button>
        </div>
        <div class="room-panel__size">
          <input
            :value="room.geometry.width"
            type="number"
            inputmode="decimal"
            min="0.5"
            max="30"
            step="0.1"
            class="input room-panel__side"
            :aria-label="t('builder.roomPanel.widthAriaLabel', { name: room.name })"
            @change="applySide(room, 'width', $event)"
            @keydown.enter="($event.target as HTMLInputElement).blur()"
          >
          <span class="room-panel__times" aria-hidden="true">×</span>
          <input
            :value="room.geometry.length"
            type="number"
            inputmode="decimal"
            min="0.5"
            max="30"
            step="0.1"
            class="input room-panel__side"
            :aria-label="t('builder.roomPanel.lengthAriaLabel', { name: room.name })"
            @change="applySide(room, 'length', $event)"
            @keydown.enter="($event.target as HTMLInputElement).blur()"
          >
          <span class="room-panel__unit">{{ t('builder.unit.m') }}</span>
        </div>
        <p v-if="isRoomIntersecting(room.id)" class="room-panel__conflict text-small">
          {{ t('builder.roomPanel.overlap') }}
        </p>
      </li>
    </ul>

    <!-- Нативный select как кнопка "+ Добавить": сразу выбор типа, на
         телефоне — системный список, без своего выпадающего меню. -->
    <label class="room-panel__add">
      <UiIcon name="plus" :size="14" />
      <span>{{ t('builder.roomList.addRoom') }}</span>
      <select class="room-panel__add-select" :aria-label="t('builder.roomList.addRoom')" @change="addRoom">
        <option value="" disabled selected>{{ t('builder.roomPanel.addPlaceholder') }}</option>
        <option v-for="value in ROOM_LIST_TYPES" :key="value" :value="value">
          {{ t(`builder.roomTypes.${value}`) }}
        </option>
      </select>
    </label>

    <!-- Двери/окна, которых не хватает (новая комната, ручной план): та же
         расстановка, что при построении из списка (geometry/autoOpenings). -->
    <button
      v-if="missingAutoOpeningsCount > 0"
      type="button"
      class="room-panel__add room-panel__auto"
      @click="addAutoOpenings()"
    >
      <UiIcon name="door" :size="14" />
      <span>{{ t('builder.roomPanel.autoOpenings', { count: missingAutoOpeningsCount }) }}</span>
    </button>

    <p class="text-small room-panel__hint">
      {{ t('builder.roomPanel.hint') }}
    </p>
  </section>
</template>

<style scoped>
.room-panel {
  padding: var(--space-4);
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.room-panel__header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-2);
}

.room-panel__title {
  margin: 0;
  font-size: var(--font-body-size);
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.room-panel__count {
  min-width: 20px;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--color-surface-subtle);
  font-size: var(--font-small-size);
  font-weight: 500;
  color: var(--color-text-secondary);
  text-align: center;
}

.room-panel__total,
.room-panel__empty,
.room-panel__hint {
  color: var(--color-text-secondary);
  margin: 0;
}

.room-panel__rows {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.room-panel__row {
  padding: var(--space-2);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-input);
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.room-panel__row--selected {
  border-color: var(--color-primary);
  background: var(--color-primary-subtle);
}

.room-panel__line {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.room-panel__name {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 2px 0;
  border: none;
  background: none;
  font: inherit;
  font-weight: 500;
  color: var(--color-text);
  text-align: left;
  cursor: pointer;
}

.room-panel__name-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.room-panel__name:hover .room-panel__name-text {
  text-decoration: underline;
}

.room-panel__alert {
  flex-shrink: 0;
  color: var(--color-error);
}

.room-panel__area {
  color: var(--color-text-secondary);
  white-space: nowrap;
}

.room-panel__remove {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: none;
  border-radius: var(--radius-input);
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;
}

.room-panel__remove:hover {
  background: var(--color-surface-subtle);
  color: var(--color-error);
}

.room-panel__size {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.room-panel__side {
  height: 36px;
  width: 0;
  flex: 1;
  padding: 0 var(--space-2);
  text-align: center;
}

.room-panel__times,
.room-panel__unit {
  color: var(--color-text-muted);
  font-size: var(--font-small-size);
}

.room-panel__conflict {
  margin: 0;
  color: var(--color-error);
}

/* Desktop: сайдбар sticky (Builder.vue) — длинный список не должен
   выталкивать свойства и расчёты за экран, прокручивается сам. */
@media (min-width: 1101px) {
  .room-panel__rows {
    max-height: 40vh;
    overflow-y: auto;
  }
}

/* Select поверх всей "кнопки" (opacity 0): клик/тап открывает системный
   список типов, а видна обычная ссылка "+ Добавить комнату". */
.room-panel__add {
  position: relative;
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  min-height: 36px;
  padding: 0 var(--space-2);
  border-radius: var(--radius-input);
  color: var(--color-primary);
  font-weight: 500;
  cursor: pointer;
}

.room-panel__auto {
  border: none;
  background: none;
  font-family: var(--font-family);
  font-size: inherit;
  text-align: left;
}

.room-panel__add:hover {
  background: var(--color-surface-subtle);
}

.room-panel__add:focus-within {
  box-shadow: 0 0 0 3px var(--color-primary-subtle);
}

.room-panel__add-select {
  position: absolute;
  inset: 0;
  width: 100%;
  opacity: 0;
  cursor: pointer;
}
</style>
