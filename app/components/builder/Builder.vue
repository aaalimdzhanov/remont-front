<script setup lang="ts">
import { PLAN_ESTIMATE_KEY, usePlanEstimate } from '~/composables/usePlanEstimate'
import { parsePlanEstimateQuery } from '~/utils/planEstimate'

const { document: buildingDocument, hasBuilding, createBuilding, cancelPlacingOpening, deleteSelected, selectedObject, clearSelection, pendingOpeningType, canUndo, canRedo, undo, redo } = useBuilding()
const { showDimensions, toggleDimensions, roomDrawActive, deactivateRoomDraw, closePanelsToken } = useEditorView()
const { t } = useI18n()

const width = ref(10)
const length = ref(12)
const viewMode = ref<'2d' | '3d'>('2d')
// Пустой план: по умолчанию — комнаты списком (RoomListSetup), "Нарисовать
// вручную" — прежняя форма внешних размеров здания.
const setupMode = ref<'list' | 'draw'>('list')

// Смета по плану — один экземпляр на редактор: строка итогов под планом
// (BuilderPlanEstimateBar) и карточка в сайдбаре/bottom sheet
// (BuilderPlanEstimateCard) делят выбранный вид ремонта, отделку и цену.
// Параметры стартуют с тех, что человек выбрал в калькуляторе (?type=&
// repair=&finish=, см. RenovationQuickEstimate.vue).
const route = useRoute()
const planEstimate = usePlanEstimate({
  floorArea: () => buildingDocument.value.calculated.areas.floor,
  building: () => buildingDocument.value,
  initial: parsePlanEstimateQuery(route.query),
})
provide(PLAN_ESTIMATE_KEY, planEstimate)
onMounted(() => void planEstimate.recalculateNow())
onBeforeUnmount(planEstimate.dispose)

// <1100px карточка сметы — bottom sheet по кнопке "Подробнее". Не может
// быть открыта одновременно со свойствами выделенного объекта (тоже sheet
// на телефоне) — открытие одного закрывает другое.
const estimateSheetOpen = ref(false)
// <1100px список комнат — тоже нижняя панель, по "Изменить" в строке
// "Комнаты" под планом (BuilderRoomsBar). Открыта только одна панель.
const roomsSheetOpen = ref(false)
function openEstimateSheet() {
  clearSelection()
  roomsSheetOpen.value = false
  estimateSheetOpen.value = true
}
function openRoomsSheet() {
  clearSelection()
  estimateSheetOpen.value = false
  roomsSheetOpen.value = true
}
function closeSheets() {
  estimateSheetOpen.value = false
  roomsSheetOpen.value = false
  clearSelection()
}
// ?estimate=1 — пункт "Смета" навигации проекта (ProjectNavigation): на
// <1100px открыть смету нижней панелью, на desktop — прокрутить к карточке
// сметы в сайдбаре. Параметр потом убирается из адреса (повторный тап по
// "Смета" снова его добавит и снова сработает).
const estimateCardRef = ref<HTMLElement | null>(null)
const router = useRouter()
watch(() => route.query.estimate, async (value) => {
  if (value !== '1') return
  const narrow = typeof window !== 'undefined' && (window.matchMedia?.('(max-width: 1100px)').matches ?? false)
  if (narrow) openEstimateSheet()
  else {
    await nextTick()
    estimateCardRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const { estimate: _estimate, ...rest } = route.query
  void router.replace({ query: rest })
}, { immediate: true })

// "План" в навигации проекта, когда план уже открыт: закрыть панели.
watch(closePanelsToken, () => closeSheets())

// Выбор объекта (в т.ч. тап по названию комнаты в списке) открывает его
// свойства — остальные панели закрываются.
watch(selectedObject, (value) => {
  if (value) {
    estimateSheetOpen.value = false
    roomsSheetOpen.value = false
  }
})

// "Выделить" — активный инструмент по умолчанию, пока не включён режим
// рисования помещения или ожидания клика для двери/окна (см. RoomTool.vue/
// OpeningTool.vue — у них уже есть свой active-индикатор через те же
// roomDrawActive/pendingOpeningType, здесь просто зеркальное условие).
const isSelectToolActive = computed(() => !roomDrawActive.value && !pendingOpeningType.value)

function submitBuildingForm() {
  if (width.value <= 0 || length.value <= 0) return
  createBuilding(width.value, length.value)
}

// Инструмент "Выделить" должен снимать любой активный режим ожидания клика —
// и "+ Дверь"/"+ Окно" (уже было), и рисование помещения протяжкой (новое).
function activateSelectTool() {
  cancelPlacingOpening()
  deactivateRoomDraw()
}

// 2D = редактирование, 3D = просмотр (см. задание "ИСПРАВИТЬ UX BUILDER В
// РЕЖИМЕ 3D"). Переключение в любую сторону сбрасывает активный
// инструмент в Select — заходя в 3D, нельзя "унести" туда открытый
// pending opening/room draw (иначе Plan2D, которого в 3D даже нет в DOM,
// никогда не получит клик, которого ждёт подсказка "Нарисуйте
// прямоугольник..." — ровно баг из задания); выходя обратно в 2D,
// пользователь намеренно не получает старый инструмент автоматически
// (задание, секция 4: "более предсказуемый UX") — сам решает, что делать
// дальше. Room/Door/Window-кнопки в 3D скрыты в template ниже (v-if), сами
// addRoom/addOpening не менялись.
watch(viewMode, activateSelectTool)

// Клавиатурные шорткаты (V/R/D/O/M/Delete/Escape) — только в 2D-режиме и
// только пока фокус не в поле ввода (иначе, например, буква "р" при наборе
// "Гостиная" переключала бы инструмент вместо ввода текста). W/T не назначены
// — в редакторе нет инструмента стен и текстовых аннотаций. Undo/Redo
// (Cmd/Ctrl+Z, Cmd/Ctrl+Shift+Z, Ctrl+Y) — ниже, отдельно: в отличие от
// V/R/D/O/M работают и в 3D (Building один и тот же независимо от вида).
function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  return ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

function triggerTool(tool: string) {
  document.querySelector<HTMLElement>(`[data-tool="${tool}"]`)?.click()
}

function onKeydown(event: KeyboardEvent) {
  if (isTypingTarget(event.target)) return

  // Cmd/Ctrl+Z / Cmd/Ctrl+Shift+Z / Ctrl+Y — должны перехватываться раньше
  // общего "return при любом modifier key" ниже (иначе он бы их глушил), и
  // раньше проверки 2D-режима (Undo/Redo не привязаны к виду). Native
  // browser undo внутри input/textarea уже не трогается — isTypingTarget
  // выше возвращает раньше, этот блок до него не доходит.
  if ((event.metaKey || event.ctrlKey) && !event.altKey) {
    if (!event.shiftKey && (event.key === 'z' || event.key === 'Z')) {
      event.preventDefault()
      undo()
      return
    }
    if (
      (event.shiftKey && (event.key === 'z' || event.key === 'Z'))
      || (!event.shiftKey && (event.key === 'y' || event.key === 'Y'))
    ) {
      event.preventDefault()
      redo()
      return
    }
  }

  if (viewMode.value !== '2d') return
  if (event.metaKey || event.ctrlKey || event.altKey) return

  switch (event.key) {
    case 'v':
    case 'V':
      activateSelectTool()
      break
    case 'r':
    case 'R':
      triggerTool('room')
      break
    case 'd':
    case 'D':
      triggerTool('door')
      break
    case 'o':
    case 'O':
      triggerTool('window')
      break
    case 'm':
    case 'M':
      toggleDimensions()
      break
    case 'Delete':
    case 'Backspace':
      event.preventDefault()
      deleteSelected()
      break
    case 'Escape':
      // Во время рисования помещения — отменяет текущий preview, ничего не
      // создавая (Plan2D сбрасывает свою локальную drag-протяжку по watch за
      // roomDrawActive). Если рисование не активно — снимает режим ожидания
      // клика для двери/окна, если он был включён. Building JSON не трогается.
      activateSelectTool()
      estimateSheetOpen.value = false
      break
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div class="builder">
    <div v-if="!hasBuilding" class="builder__setup">
      <BuilderRoomListSetup v-if="setupMode === 'list'" @draw="setupMode = 'draw'" />
      <div v-else class="card builder__setup-card">
        <h2 class="text-h2">
          {{ t('builder.setupTitle') }}
        </h2>
        <p class="text-secondary builder__setup-hint">
          {{ t('builder.setupHint') }}
        </p>
        <form class="builder__setup-form" @submit.prevent="submitBuildingForm">
          <label class="field">
            <span class="field__label">{{ t('builder.widthLabel') }}</span>
            <input v-model.number="width" type="number" min="1" step="0.1" class="input" required>
          </label>
          <label class="field">
            <span class="field__label">{{ t('builder.lengthLabel') }}</span>
            <input v-model.number="length" type="number" min="1" step="0.1" class="input" required>
          </label>
          <button type="submit" class="btn btn-primary">
            {{ t('builder.createBuilding') }}
          </button>
        </form>
        <button type="button" class="btn btn-ghost btn-sm builder__setup-back" @click="setupMode = 'list'">
          {{ t('builder.roomList.backToList') }}
        </button>
      </div>
    </div>

    <div v-else class="builder__workspace">
      <aside class="builder__tools panel">
        <button
          type="button"
          class="tool-btn"
          :class="{ 'tool-btn--active': isSelectToolActive }"
          data-tool="select"
          :aria-label="t('builder.selectToolAriaLabel')"
          :aria-pressed="isSelectToolActive"
          @click="activateSelectTool"
        >
          <UiIcon name="select" :size="18" />
          {{ t('builder.select') }}
        </button>
        <!-- 3D = просмотр, не редактирование (см. задание "ИСПРАВИТЬ UX
             BUILDER В РЕЖИМЕ 3D") — Помещение/Дверь/Окно скрыты, а не
             disabled: в 3D создавать геометрию нельзя в принципе (Plan2D,
             на клик по которому они рассчитаны, здесь даже не в DOM). -->
        <template v-if="viewMode === '2d'">
          <BuilderRoomTool />
          <BuilderOpeningTool />
        </template>
      </aside>

      <div class="builder__canvas-area">
        <div class="builder__canvas-toolbar">
          <div class="builder__toolbar-left">
            <!-- Undo/Redo — секция 11 задания: рядом с остальными Builder
                 controls (не в Global Header), слева от 2D/3D (приоритет
                 "editing controls -> view controls" из той же секции). Кнопки
                 остаются на месте и в disabled-состоянии (не скрываются),
                 чтобы layout не прыгал — секция 12. -->
            <div class="builder__history-actions">
              <button
                type="button"
                class="builder__history-btn"
                :disabled="!canUndo"
                :aria-label="t('builder.undoAriaLabel')"
                :title="t('builder.undoAriaLabel')"
                @click="undo"
              >
                <UiIcon name="undo" :size="16" />
              </button>
              <button
                type="button"
                class="builder__history-btn"
                :disabled="!canRedo"
                :aria-label="t('builder.redoAriaLabel')"
                :title="t('builder.redoAriaLabel')"
                @click="redo"
              >
                <UiIcon name="redo" :size="16" />
              </button>
            </div>

            <div class="builder__view-switch">
              <button
                type="button"
                class="builder__view-btn"
                :class="{ 'builder__view-btn--active': viewMode === '2d' }"
                @click="viewMode = '2d'"
              >
                <UiIcon name="grid-2d" :size="16" />
                2D
              </button>
              <button
                type="button"
                class="builder__view-btn"
                :class="{ 'builder__view-btn--active': viewMode === '3d' }"
                @click="viewMode = '3d'"
              >
                <UiIcon name="cube-3d" :size="16" />
                3D
              </button>
            </div>
          </div>

          <div class="builder__toolbar-actions">
            <!-- "Размеры" — та же showDimensions/toggleDimensions из
                 useEditorView(), что и клавиша M (см. onKeydown выше) и что
                 раньше показывалась отдельной кнопкой в левой панели
                 инструментов: один и тот же state, просто здесь ей место
                 рядом с переключателем вида, а не среди инструментов
                 рисования. Building JSON (техническая деталь архитектуры)
                 сюда больше не выводится — пользователь не должен её видеть,
                 сам документ никуда не делся (см. useBuilding()). -->
            <button
              type="button"
              class="builder__dimensions-toggle"
              :class="{ 'builder__dimensions-toggle--active': showDimensions }"
              :aria-label="t('builder.dimensionsAriaLabel')"
              :aria-pressed="showDimensions"
              @click="toggleDimensions"
            >
              <UiIcon v-if="showDimensions" name="check" :size="14" />
              <UiIcon v-else name="dimension" :size="16" />
              {{ t('builder.dimensions') }}
            </button>

            <!-- Save переехал сюда из DraftHeader.vue (см. задание
                 "ПЕРЕРАЗМЕСТИТЬ 'СОХРАНИТЬ ПРОЕКТ' В BUILDER") — тот же
                 BuilderSaveButton.vue, не менявшийся: тот же save handler
                 (saveSessionAfterAuth/createProjectFromDraft), тот же
                 auth-redirect. Компонент сам решает, показываться ли
                 (v-if="projectId === null" внутри него) — на authenticated
                 /projects/{id} (Builder.vue тот же компонент для обоих
                 режимов) здесь ничего не рендерится, EditorHeader.vue со
                 своим save-статусом не затронут. -->
            <BuilderSaveButton />
          </div>
        </div>

        <BuilderPlan2D v-if="viewMode === '2d'" class="builder__plan" />
        <div v-else class="builder__plan">
          <ClientOnly>
            <!-- Lazy: three.js (самая тяжёлая зависимость проекта) грузится
                 отдельным чанком только при первом переключении в 3D, а не
                 вместе с Builder — в 2D-режиме он не нужен вообще. -->
            <LazyBuilderViewer3D />
            <template #fallback>
              <div class="builder__viewer-fallback">
                {{ t('builder.loading3d') }}
              </div>
            </template>
          </ClientOnly>
        </div>

        <BuilderStatusBar v-if="viewMode === '2d'" />
        <BuilderPlanEstimateBar class="builder__estimate-bar" @open="openEstimateSheet" />
        <BuilderRoomsBar class="builder__rooms-bar" @open="openRoomsSheet" />
      </div>

      <!-- Entry point в Work Builder (см. задание "Поднять кнопку
           непосредственно под Builder canvas") — следующий логичный шаг сразу
           после плана, ДО "Выберите объект"/"Расчёты" в сайдбаре, а не после
           них. BuilderWorksCta.vue сам по себе не содержит ничего, кроме
           навигации/i18n (см. doc comment в том файле) — здесь только его
           место в сетке (см. .builder__works-cta-slot ниже), геометрия/
           canvas/tools этим не затронуты. -->
      <BuilderWorksCta class="builder__works-cta-slot" />

      <div class="builder__sidebar">
        <div class="builder__rooms" :class="{ 'builder__rooms--sheet': roomsSheetOpen }">
          <button
            v-if="roomsSheetOpen"
            type="button"
            class="btn btn-ghost btn-sm builder__sheet-close"
            :aria-label="t('builder.roomsBar.closeAriaLabel')"
            @click="roomsSheetOpen = false"
          >
            <UiIcon name="close" :size="14" />
            {{ t('common.close') }}
          </button>
          <BuilderRoomList />
        </div>
        <!-- На мобильном (см. @media 640px ниже) эта же панель становится
             bottom sheet, а не просто блоком под канвасом: открывается по
             выделению объекта, закрывается кнопкой/тапом по фону — на
             десктопе класс и кнопка закрытия ничего не меняют. -->
        <div class="builder__properties" :class="{ 'builder__properties--sheet': selectedObject }">
          <button
            v-if="selectedObject"
            type="button"
            class="btn btn-ghost btn-sm builder__sheet-close"
            :aria-label="t('builder.closePropertiesAriaLabel')"
            @click="clearSelection"
          >
            <UiIcon name="close" :size="14" />
            {{ t('common.close') }}
          </button>
          <BuilderPropertiesPanel />
        </div>
        <div ref="estimateCardRef" class="builder__estimate" :class="{ 'builder__estimate--sheet': estimateSheetOpen }">
          <button
            v-if="estimateSheetOpen"
            type="button"
            class="btn btn-ghost btn-sm builder__sheet-close"
            :aria-label="t('builder.planEstimate.closeAriaLabel')"
            @click="estimateSheetOpen = false"
          >
            <UiIcon name="close" :size="14" />
            {{ t('common.close') }}
          </button>
          <BuilderPlanEstimateCard />
        </div>
      </div>

      <div
        v-if="selectedObject || estimateSheetOpen || roomsSheetOpen"
        class="builder__sheet-backdrop"
        :class="{ 'builder__sheet-backdrop--estimate': estimateSheetOpen || roomsSheetOpen }"
        aria-hidden="true"
        @click="closeSheets"
      />
    </div>
  </div>
</template>

<style scoped>
.builder {
  padding: var(--space-6);
}

.builder__setup {
  display: flex;
  justify-content: center;
  padding-top: var(--space-16);
}

.builder__setup-card {
  padding: var(--space-8);
  max-width: 360px;
  width: 100%;
}

.builder__setup-hint {
  margin: var(--space-2) 0 var(--space-6);
}

.builder__setup-form {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.builder__setup-back {
  margin-top: var(--space-4);
  width: 100%;
}

@media (max-width: 560px) {
  .builder {
    padding: var(--space-4);
  }

  .builder__setup {
    padding-top: var(--space-4);
  }
}

/* grid-template-rows: 2 строки — canvas/toolbar/statusbar сверху, CTA сразу
   под ним (см. .builder__works-cta-slot) — tools/sidebar растянуты на обе
   строки (grid-row: 1 / 3), чтобы по-прежнему визуально стоять РЯДОМ с
   canvas+CTA целиком, а не только рядом с одной из двух строк. Явные
   grid-column/grid-row ниже обязательны именно из-за этого — без них
   auto-placement расставил бы 4 grid-элемента (tools, canvas-area, CTA,
   sidebar) по порядку DOM в 3 колонки × N строк "построчно" и CTA занял бы
   место sidebar в первой строке, а sidebar уехал бы во вторую колонку второй
   строки — совсем не та раскладка. */
.builder__workspace {
  display: grid;
  grid-template-columns: 168px 1fr 260px;
  /* auto 1fr, а не auto auto: правая панель (сетка на обе строки) бывает
     намного выше холста, и при auto auto её высота делилась между строками —
     CTA уезжал далеко вниз от холста. Теперь весь лишний рост уходит во
     вторую строку под CTA, а сам CTA стоит сразу под холстом. */
  grid-template-rows: auto 1fr;
  gap: var(--space-5);
  align-items: start;
}

.builder__tools {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  padding: var(--space-3);
  position: sticky;
  top: var(--space-4);
  grid-column: 1;
  grid-row: 1 / 3;
}

.builder__canvas-area {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
  grid-column: 2;
  grid-row: 1;
}

.builder__works-cta-slot {
  grid-column: 2;
  grid-row: 2;
  min-width: 0;
  /* Финальная визуальная полировка (см. задание) — промежуток CTA → "Выберите
     объект" складывается из ДВУХ раздельных значений: grid-gap этого
     workspace (var(--space-5)=20px, var(--space-3)=12px <640px — см. ниже) и
     собственного верхнего padding(var(--space-8)=32px) у approved
     .properties__empty (main.css) — тот padding не трогаем, он общий для
     ЛЮБОГО "ничего не выбрано" состояния properties-панели, не только
     соседства с этой кнопкой. Отрицательный margin-bottom здесь — точечная,
     токен-based поправка только для стыка CTA→дальше (не меняет gap между
     остальными элементами workspace): итог ~36px на <640px, ~44px на
     ≥640px — оба в целевом диапазоне 32–48px. */
  margin-bottom: calc(-1 * var(--space-2));
}

.builder__canvas-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}

/* "Размеры" + Save как одна группа на правом краю toolbar'а (см. задание
   "ПЕРЕРАЗМЕСТИТЬ 'СОХРАНИТЬ ПРОЕКТ' В BUILDER") — обёртка нужна, чтобы
   justify-content:space-between у .builder__canvas-toolbar по-прежнему
   развёл ровно ДВЕ стороны (2D/3D слева, {Размеры, Save} справа), а не
   растащил все три элемента по отдельности (что развело бы Размеры в
   середину строки). */
.builder__toolbar-actions {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.builder__toolbar-left {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.builder__history-actions {
  display: flex;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-button);
  overflow: hidden;
}

.builder__history-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: none;
  background: var(--color-surface);
  color: var(--color-text-secondary);
  cursor: pointer;
}

.builder__history-btn + .builder__history-btn {
  border-left: 1px solid var(--color-border);
}

.builder__history-btn:hover:not(:disabled) {
  background: var(--color-primary-subtle);
  color: var(--color-text);
}

.builder__history-btn:disabled {
  color: var(--color-text-muted);
  opacity: 0.5;
  cursor: not-allowed;
}

.builder__view-switch {
  display: flex;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-button);
  overflow: hidden;
}

.builder__view-btn {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-4);
  border: none;
  background: var(--color-surface);
  font-family: var(--font-family);
  font-size: var(--font-small-size);
  cursor: pointer;
  color: var(--color-text-secondary);
}

.builder__view-btn + .builder__view-btn {
  border-left: 1px solid var(--color-border);
}

.builder__view-btn--active {
  background: var(--color-primary-subtle);
  color: var(--color-text);
  font-weight: 500;
}

.builder__viewer-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 480px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
  color: var(--color-text-muted);
  font-size: var(--font-body-size);
  background: var(--color-surface);
}

.builder__plan {
  /* Без этого флекс/grid-элемент не может сжаться уже своего контента: канвас
     3D-сцены передаёт свой width-атрибут как контентный минимум, из-за чего
     ResizeObserver в Viewer3D.vue раз за разом чуть увеличивал контейнер,
     canvas подстраивался под новый размер — и так по кругу, без остановки
     (в Chrome это видно, в Safari — нет, там другая реализация flexbox). */
  min-width: 0;
}

.builder__sidebar {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  position: sticky;
  top: var(--space-4);
  grid-column: 3;
  grid-row: 1 / 3;
}

.builder__sheet-close {
  display: none;
}

.builder__sheet-backdrop {
  display: none;
}

/* Строка итогов под планом — только там, где сайдбар уезжает вниз
   (<1100px, см. ниже); на desktop карточка сметы и так видна справа. */
.builder__estimate-bar,
.builder__rooms-bar {
  display: none;
}

.builder__dimensions-toggle {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  height: 32px;
  padding: 0 var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-button);
  background: var(--color-surface);
  font-family: var(--font-family);
  font-size: var(--font-small-size);
  color: var(--color-text-secondary);
  cursor: pointer;
}

.builder__dimensions-toggle:hover {
  border-color: var(--color-border-strong);
  color: var(--color-text);
}

.builder__dimensions-toggle--active {
  background: var(--color-primary-subtle);
  border-color: var(--color-primary);
  color: var(--color-text);
  font-weight: 500;
}

/* <1100px: раскладка стеком, в порядке DOM (tools → canvas-area → CTA →
   sidebar — именно этот порядок и был целью, см. задание) — явные
   grid-column/grid-row из desktop-версии выше обязательно сбрасываются в
   auto, иначе 2-строчная desktop-сетка осталась бы активной и в один столбец
   не схлопнулась бы так, как нужно. */
@media (max-width: 1100px) {
  .builder__workspace {
    grid-template-columns: 1fr;
    grid-template-rows: none;
  }

  .builder__tools,
  .builder__canvas-area,
  .builder__works-cta-slot,
  .builder__sidebar {
    grid-column: auto;
    grid-row: auto;
  }

  .builder__tools {
    position: static;
  }

  .builder__sidebar {
    position: static;
  }

  .builder__estimate-bar,
  .builder__rooms-bar {
    display: flex;
    margin-top: var(--space-3);
  }

  /* Карточка сметы и список комнат — только как bottom sheet по
     "Подробнее"/"Изменить": в потоке под канвасом их заменяют строки. */
  .builder__estimate,
  .builder__rooms {
    display: none;
  }

  .builder__estimate--sheet,
  .builder__rooms--sheet {
    display: block;
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 30;
    max-height: 85vh;
    overflow-y: auto;
    background: var(--color-surface);
    border-top-left-radius: var(--radius-modal);
    border-top-right-radius: var(--radius-modal);
    box-shadow: var(--shadow-modal);
    padding: var(--space-2) var(--space-2) calc(var(--space-2) + env(safe-area-inset-bottom));
  }

  .builder__estimate--sheet .builder__sheet-close,
  .builder__rooms--sheet .builder__sheet-close {
    display: flex;
    margin: 0 0 var(--space-2) auto;
  }

  .builder__rooms--sheet :deep(.room-panel) {
    border: none;
  }

  .builder__estimate--sheet :deep(.plan-estimate) {
    border: none;
  }

  .builder__sheet-backdrop--estimate {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 25;
    background: rgba(37, 37, 37, 0.28);
  }
}

/* Mobile composition, не "сжатый desktop": инструменты — компактная
   горизонтальная прокручиваемая полоса над канвасом (а не левая колонка,
   которая на узком экране просто налезала бы на остальное), свойства и
   расчёты — блоками под канвасом. Editor logic не меняется, только layout. */
@media (max-width: 640px) {
  .builder {
    padding: var(--space-3);
  }

  .builder__workspace {
    gap: var(--space-3);
  }

  /* 4 равные колонки (25% каждая), а не flex-row + justify-content:center —
     тот подход центрировал ГРУППУ как единый блок, но сами колонки внутри
     оставались неравными (ширина каждой кнопки зависела от длины текста).
     minmax(0,1fr) даёт колонкам одинаковую ширину и позволяет им сжиматься
     ниже natural content width, не создавая horizontal overflow. */
  .builder__tools {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-1);
    padding: var(--space-2);
  }

  /* .room-tool/.opening-tool — обёртки, нужные для desktop-колонки (там это
     просто div с одной/двумя кнопками). На mobile display:contents убирает
     сам div из раскладки, и его кнопки (в т.ч. обе — Дверь и Окно) становятся
     прямыми grid-элементами .builder__tools — иначе "Дверь"+"Окно" оказались
     бы зажаты вдвоём в одну четверть ширины вместо того, чтобы занять по
     отдельной равной колонке каждая. Их fixed-position hint-блоки (см. ниже)
     это не затрагивает — position:fixed выводит их из grid-раскладки. */
  .builder__tools :deep(.room-tool),
  .builder__tools :deep(.opening-tool) {
    display: contents;
  }

  /* Компактная квадратная кнопка (иконка сверху, подпись снизу), каждая
     занимает свою колонку целиком и центрирует содержимое внутри неё. */
  .builder__tools :deep(.tool-btn) {
    width: 100%;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    height: 52px;
    padding: var(--space-1);
    font-size: 11px;
    line-height: 1.2;
    white-space: normal;
    text-align: center;
  }

  .builder__tools :deep(.room-tool__hint),
  .builder__tools :deep(.opening-tool__hint) {
    position: fixed;
    left: var(--space-3);
    right: var(--space-3);
    bottom: var(--space-3);
    z-index: 20;
    box-shadow: var(--shadow-modal);
  }

  .builder__canvas-toolbar {
    flex-wrap: wrap;
  }

  /* Properties Panel как bottom sheet: открывается по выделению объекта,
     не перекрывает экран целиком (max-height), закрывается кнопкой или
     тапом по затемнённому фону — а не остаётся просто блоком под канвасом. */
  .builder__properties--sheet {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 30;
    max-height: 70vh;
    overflow-y: auto;
    background: var(--color-surface);
    border-top-left-radius: var(--radius-modal);
    border-top-right-radius: var(--radius-modal);
    box-shadow: var(--shadow-modal);
    padding-top: var(--space-2);
  }

  /* "Выберите объект" на телефоне — пустой блок во весь экран: свойства
     здесь и так открываются sheet'ом по тапу на объект. */
  .builder__properties:not(.builder__properties--sheet) {
    display: none;
  }

  .builder__properties--sheet .builder__sheet-close {
    display: flex;
    margin: 0 var(--space-2) var(--space-2) auto;
  }

  .builder__sheet-backdrop {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 25;
    background: rgba(37, 37, 37, 0.28);
  }
}

/* Страница проекта на телефоне: внизу меню "План / Работы / Смета"
   (ProjectBottomNav, ставит класс has-project-bottom-nav на <html>). Нижние
   панели открываются над ним, а не поверх: меню остаётся видимым, и "План"
   закрывает открытую панель. 69px — высота меню (52px таб + отступы). */
@media (max-width: 767px) {
  :global(html.has-project-bottom-nav) .builder__estimate--sheet,
  :global(html.has-project-bottom-nav) .builder__rooms--sheet,
  :global(html.has-project-bottom-nav) .builder__properties--sheet {
    bottom: calc(69px + env(safe-area-inset-bottom));
    max-height: calc(85vh - 69px);
  }
}

/* <768px: ProjectBottomNav (EditorHeader.vue) занимает низ экрана —
   содержимое страницы не должно прятаться под ней. Отдельный breakpoint от
   640px выше, т.к. именно на этой ширине появляется/пропадает bottom nav
   (см. ProjectBottomNav.vue), а не там, где меняется раскладка инструментов. */
@media (max-width: 767px) {
  .builder {
    padding-bottom: calc(var(--space-3) + 64px + env(safe-area-inset-bottom));
  }
}
</style>
