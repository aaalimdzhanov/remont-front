// Состояние формы "комнаты списком" (BuilderRoomListSetup.vue). Локальное
// для экземпляра (не useState): форма живёт только до создания плана, дальше
// источник истины — Building JSON в useBuilding.
import type { RoomType } from '~/types/building'
import {
  DEFAULT_CEILING_HEIGHT,
  isRoomListValid,
  ROOM_LIST_MAX,
  roomListArea,
  roomListNames,
  roomListTemplate,
  type RoomListEntry,
  type RoomTemplateCount,
} from '~/utils/roomList'

export interface RoomListFormRow extends RoomListEntry {
  // Стабильный ключ для v-for: строки удаляются из середины списка.
  key: number
}

export function useRoomListForm(options: { template?: RoomTemplateCount } = {}) {
  let nextKey = 0
  const withKeys = (entries: RoomListEntry[]): RoomListFormRow[] => entries.map(e => ({ ...e, key: nextKey++ }))

  const template = ref<RoomTemplateCount | null>(options.template ?? 2)
  const rows = ref<RoomListFormRow[]>(withKeys(roomListTemplate(options.template ?? 2)))
  const ceilingHeight = ref<number | null>(DEFAULT_CEILING_HEIGHT)

  const isValid = computed(() => isRoomListValid(rows.value, ceilingHeight.value))
  const totalArea = computed(() => roomListArea(rows.value))
  const canAdd = computed(() => rows.value.length < ROOM_LIST_MAX)

  // Шаблон перезаписывает список целиком: это кнопка "начать с типовой",
  // а не слияние с тем, что уже введено.
  function applyTemplate(value: RoomTemplateCount) {
    template.value = value
    rows.value = withKeys(roomListTemplate(value))
  }

  function addRow(type: RoomType = 'bedroom') {
    if (!canAdd.value) return
    rows.value = [...rows.value, { type, width: 3, length: 3, key: nextKey++ }]
    template.value = null
  }

  function removeRow(key: number) {
    rows.value = rows.value.filter(r => r.key !== key)
    template.value = null
  }

  function updateRow(key: number, patch: Partial<RoomListEntry>) {
    rows.value = rows.value.map(r => (r.key === key ? { ...r, ...patch } : r))
    template.value = null
  }

  // Готовые параметры для useBuilding().createFromRoomList; null — форма
  // невалидна (кнопка "Построить план" при этом disabled).
  function toBuildParams(label: (type: RoomType) => string) {
    if (!isValid.value) return null
    const names = roomListNames(rows.value.map(r => r.type), label)
    return {
      rooms: rows.value.map((r, i) => ({ name: names[i]!, type: r.type, width: r.width!, length: r.length! })),
      ceilingHeight: ceilingHeight.value!,
    }
  }

  return { template, rows, ceilingHeight, isValid, totalArea, canAdd, applyTemplate, addRow, removeRow, updateRow, toBuildParams }
}
