<script setup lang="ts">
// Единая навигация между разделами проекта — переиспользуется и Builder'ом
// (EditorHeader.vue), и Work Builder'ом (WorkBuilderHeader.vue), вместо двух
// отдельных реализаций табов. Чисто presentational: никакого API/бизнес-логики,
// активный пункт определяется исключительно текущим route (не localStorage/
// не отдельный activeTab state) — переживает refresh, прямой заход по URL,
// browser back/forward сам по себе, потому что источник истины — useRoute().
//
// variant="top" (desktop) — 3 компактных pill-таба: План/Работы/Смета. "Проект" здесь по-прежнему не добавлен —
// на desktop рядом уже есть отдельная "← Проекты" ссылка (EditorHeader.vue/
// WorkBuilderHeader.vue), дублировать её внутри этого же ряда незачем.
//
// variant="bottom" (mobile bottom nav, см. ProjectBottomNav.vue) — те же
// пункты с иконками: План / Работы / Смета. "Проекты" здесь нет: в шапке
// редактора на телефоне уже есть "← Проекты", второй такой пункт внизу был
// дублем.
const props = withDefaults(defineProps<{ projectId: string, variant?: 'top' | 'bottom' }>(), {
  variant: 'top',
})

const route = useRoute()
const isWorksActive = computed(() => isWorksRouteActive(route.path))
const { requestClosePanels } = useEditorView()

// "План" на самой странице плана: переход на тот же адрес ничего не делает,
// поэтому просим Builder закрыть открытые панели и показать сам план.
function onPlanClick() {
  if (!isWorksActive.value) requestClosePanels()
}
const { t } = useI18n()
</script>

<template>
  <nav class="project-nav" :class="`project-nav--${variant}`" :aria-label="t('builder.navSections')">
    <NuxtLink :to="`/projects/${props.projectId}`" class="project-nav__tab" :class="{ 'project-nav__tab--active': !isWorksActive }" @click="onPlanClick">
      <UiIcon v-if="variant === 'bottom'" name="room" :size="20" />
      {{ t('builder.tabPlan') }}
    </NuxtLink>

    <NuxtLink :to="`/projects/${props.projectId}/works`" class="project-nav__tab" :class="{ 'project-nav__tab--active': isWorksActive }">
      <UiIcon v-if="variant === 'bottom'" name="list" :size="20" />
      {{ t('builder.tabWorks') }}
    </NuxtLink>

    <!-- "Смета" — смета по плану на странице плана (?estimate=1, см.
         Builder.vue): на телефоне открывается нижней панелью, на desktop —
         прокрутка к карточке сметы. Отдельной страницы у сметы нет. -->
    <NuxtLink :to="{ path: `/projects/${props.projectId}`, query: { estimate: '1' } }" class="project-nav__tab">
      <UiIcon v-if="variant === 'bottom'" name="calculator" :size="20" />
      {{ t('builder.tabEstimate') }}
    </NuxtLink>
  </nav>
</template>

<style scoped>
.project-nav {
  display: flex;
  gap: var(--space-2);
}

.project-nav--bottom {
  gap: var(--space-1);
}

.project-nav--bottom .project-nav__tab {
  flex: 1;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
  height: 52px;
  border-radius: var(--radius-input);
  font-size: 11px;
}

.project-nav__tab {
  display: inline-flex;
  align-items: center;
  height: 32px;
  padding: 0 var(--space-3);
  border-radius: 999px;
  font-size: var(--font-small-size);
  font-weight: 500;
  color: var(--color-text-secondary);
  text-decoration: none;
  cursor: pointer;
  white-space: nowrap;
}

.project-nav__tab:hover {
  background: var(--color-surface-subtle);
  color: var(--color-text);
}

.project-nav__tab--active {
  background: var(--color-primary);
  color: #fff;
}
</style>
