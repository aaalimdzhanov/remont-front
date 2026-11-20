<script setup lang="ts">
// Строка "Комнаты" под планом на <1100px (как строка сметы
// PlanEstimateBar): общая площадь и названия помещений, а сам список
// (RoomList) открывается нижней панелью по "Изменить" — чтобы длинный
// список не стоял в потоке под "Добавить работы". На desktop список и так
// виден в сайдбаре.
const emit = defineEmits<{ open: [] }>()

const { document: buildingDocument } = useBuilding()
const { t, locale } = useI18n()

const rooms = computed(() => buildingDocument.value.building.rooms.filter(r => r.geometry.type === 'rectangle'))

const totalArea = computed(() => {
  const sum = rooms.value.reduce((s, r) => s + (r.geometry.type === 'rectangle' ? r.geometry.width * r.geometry.length : 0), 0)
  return (Math.round(sum * 10) / 10).toLocaleString(locale.value === 'uz' ? 'uz-UZ' : 'ru-RU')
})

// "Гостиная, Спальня, Кухня +2" — понятнее, чем просто число помещений.
const namesText = computed(() => {
  const names = rooms.value.map(r => r.name)
  const shown = names.slice(0, 3).join(', ')
  return names.length > 3 ? `${shown} +${names.length - 3}` : shown
})
</script>

<template>
  <div v-if="rooms.length > 0" class="rooms-bar">
    <div class="rooms-bar__text">
      <span class="rooms-bar__label text-small">{{ t('builder.roomPanel.title') }}</span>
      <strong class="rooms-bar__area">{{ t('builder.roomsBar.total', { area: totalArea }) }}</strong>
      <span class="rooms-bar__names text-small">{{ namesText }}</span>
    </div>
    <button type="button" class="btn btn-secondary btn-sm rooms-bar__edit" @click="emit('open')">
      {{ t('builder.roomsBar.edit') }}
    </button>
  </div>
</template>

<style scoped>
.rooms-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
  background: var(--color-surface);
}

.rooms-bar__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.rooms-bar__label,
.rooms-bar__names {
  color: var(--color-text-secondary);
}

.rooms-bar__names {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rooms-bar__area {
  font-size: var(--font-body-lg-size, 17px);
  line-height: 1.3;
}

.rooms-bar__edit {
  flex-shrink: 0;
}
</style>
