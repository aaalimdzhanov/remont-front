<script setup lang="ts">
// Мини-план для слайда "Конструктор" (PromoSlider.vue): настоящий рендер
// через Geometry Engine (buildBuildingPreview — та же функция, что у
// превью проектов), а не картинка. demoBuilding — обычный валидный
// Building с демо-комнатами, ни в один проект не сохраняется. Перенесён из
// удалённого MarketplaceBuilderHero.vue без изменений геометрии.
import type { Building } from '~/types/building'
import { buildBuildingPreview } from '~/geometry/preview'

const { t } = useI18n()

const demoBuilding: Building = {
  id: 'demo',
  type: 'apartment',
  dimensions: { width: 8, length: 7 },
  floors: [{ id: 'f1', number: 0, elevation: 0, height: 3 }],
  rooms: [
    { id: 'living', floor_id: 'f1', name: 'Гостиная', type: 'living_room', geometry: { type: 'rectangle', width: 4.6, length: 4.2, position: { x: 0, z: 0 }, rotation: 0 } },
    { id: 'bedroom', floor_id: 'f1', name: 'Спальня', type: 'bedroom', geometry: { type: 'rectangle', width: 3.4, length: 4.2, position: { x: 4.6, z: 0 }, rotation: 0 } },
    { id: 'kitchen', floor_id: 'f1', name: 'Кухня', type: 'kitchen', geometry: { type: 'rectangle', width: 3.2, length: 2.8, position: { x: 0, z: 4.2 }, rotation: 0 } },
    { id: 'hallway', floor_id: 'f1', name: 'Прихожая', type: 'hallway', geometry: { type: 'rectangle', width: 2.4, length: 2.8, position: { x: 3.2, z: 4.2 }, rotation: 0 } },
    { id: 'bathroom', floor_id: 'f1', name: 'С/У', type: 'bathroom', geometry: { type: 'rectangle', width: 2.4, length: 2.8, position: { x: 5.6, z: 4.2 }, rotation: 0 } },
  ],
  walls: [
    { id: 'wall-ext-top', floor_id: 'f1', type: 'exterior', start: { x: 0, z: 0 }, end: { x: 8, z: 0 }, height: 3, thickness: 0.2, room_ids: ['living', 'bedroom'] },
    { id: 'wall-ext-bottom', floor_id: 'f1', type: 'exterior', start: { x: 0, z: 7 }, end: { x: 8, z: 7 }, height: 3, thickness: 0.2, room_ids: ['kitchen', 'hallway', 'bathroom'] },
    { id: 'wall-ext-left', floor_id: 'f1', type: 'exterior', start: { x: 0, z: 0 }, end: { x: 0, z: 7 }, height: 3, thickness: 0.2, room_ids: ['living', 'kitchen'] },
    { id: 'wall-ext-right', floor_id: 'f1', type: 'exterior', start: { x: 8, z: 0 }, end: { x: 8, z: 7 }, height: 3, thickness: 0.2, room_ids: ['bedroom', 'bathroom'] },
    { id: 'wall-int-row1', floor_id: 'f1', type: 'interior', start: { x: 4.6, z: 0 }, end: { x: 4.6, z: 4.2 }, height: 3, thickness: 0.2, room_ids: ['living', 'bedroom'] },
    { id: 'wall-int-split', floor_id: 'f1', type: 'interior', start: { x: 0, z: 4.2 }, end: { x: 8, z: 4.2 }, height: 3, thickness: 0.2, room_ids: ['living', 'bedroom', 'kitchen', 'hallway', 'bathroom'] },
    { id: 'wall-int-row2a', floor_id: 'f1', type: 'interior', start: { x: 3.2, z: 4.2 }, end: { x: 3.2, z: 7 }, height: 3, thickness: 0.2, room_ids: ['kitchen', 'hallway'] },
    { id: 'wall-int-row2b', floor_id: 'f1', type: 'interior', start: { x: 5.6, z: 4.2 }, end: { x: 5.6, z: 7 }, height: 3, thickness: 0.2, room_ids: ['hallway', 'bathroom'] },
  ],
  openings: [
    { id: 'door-entrance', type: 'door', wall_id: 'wall-ext-bottom', dimensions: { width: 0.9, height: 2.1 }, position: { offset: 3.6, bottom: 0 } },
    { id: 'door-living-kitchen', type: 'door', wall_id: 'wall-int-split', dimensions: { width: 0.9, height: 2.1 }, position: { offset: 1.6, bottom: 0 } },
    { id: 'door-living-bedroom', type: 'door', wall_id: 'wall-int-row1', dimensions: { width: 0.9, height: 2.1 }, position: { offset: 1.5, bottom: 0 } },
    { id: 'window-living', type: 'window', wall_id: 'wall-ext-left', dimensions: { width: 1.6, height: 1.4 }, position: { offset: 1.5, bottom: 0.9 } },
    { id: 'window-bedroom', type: 'window', wall_id: 'wall-ext-top', dimensions: { width: 1.4, height: 1.4 }, position: { offset: 5.6, bottom: 0.9 } },
    { id: 'window-bathroom', type: 'window', wall_id: 'wall-ext-right', dimensions: { width: 1, height: 1.4 }, position: { offset: 5, bottom: 0.9 } },
  ],
  stairs: [],
  roof: null,
  elements: [],
}

const MARGIN = 0.3
const preview = buildBuildingPreview(demoBuilding)
const viewBox = `${-MARGIN} ${-MARGIN} ${preview.viewBoxWidth + MARGIN * 2} ${preview.viewBoxHeight + MARGIN * 2}`

const NAME_KEYS: Record<string, string> = {
  living: 'promo.roomLiving',
  bedroom: 'promo.roomBedroom',
  kitchen: 'promo.roomKitchen',
  hallway: 'promo.roomHallway',
  bathroom: 'promo.roomBathroom',
}

const labels = demoBuilding.rooms.map((room) => {
  const g = room.geometry as Extract<typeof room.geometry, { type: 'rectangle' }>
  return {
    id: room.id,
    nameKey: NAME_KEYS[room.id] ?? room.id,
    area: g.width * g.length,
    cx: g.position.x + g.width / 2,
    cy: g.position.z + g.length / 2,
  }
})
</script>

<template>
  <svg :viewBox="viewBox" preserveAspectRatio="xMidYMid meet" class="promo-plan" aria-hidden="true">
    <rect v-for="(r, i) in preview.roomRects" :key="`room-${i}`" :x="r.x" :y="r.y" :width="r.width" :height="r.height" class="promo-plan__room" />
    <rect v-for="(r, i) in preview.wallRects" :key="`wall-${i}`" :x="r.x" :y="r.y" :width="r.width" :height="r.height" class="promo-plan__wall" />
    <rect v-for="(r, i) in preview.windowRects" :key="`window-${i}`" :x="r.x" :y="r.y" :width="r.width" :height="r.height" class="promo-plan__window" />
    <rect v-for="(r, i) in preview.doorRects" :key="`door-${i}`" :x="r.x" :y="r.y" :width="r.width" :height="r.height" class="promo-plan__door" />
    <template v-for="label in labels" :key="label.id">
      <text :x="label.cx" :y="label.cy - 0.18" text-anchor="middle" class="promo-plan__name">{{ t(label.nameKey) }}</text>
      <text :x="label.cx" :y="label.cy + 0.3" text-anchor="middle" class="promo-plan__area">{{ label.area.toFixed(1) }} {{ t('builder.unit.m2') }}</text>
    </template>
  </svg>
</template>

<style scoped>
.promo-plan {
  display: block;
  width: 100%;
  height: 100%;
}

.promo-plan__room { fill: #F2EFE9; }
.promo-plan__wall { fill: var(--color-graphite); }
.promo-plan__door { fill: #EDE3D3; }
.promo-plan__window { fill: #E3EEF1; }

.promo-plan__name {
  font-size: 0.32px;
  font-weight: 600;
  fill: var(--color-graphite);
}

.promo-plan__area {
  font-size: 0.26px;
  fill: var(--color-text-secondary);
}
</style>
