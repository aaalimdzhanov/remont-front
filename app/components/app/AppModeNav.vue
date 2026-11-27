<script setup lang="ts">
import { badgeLabel } from '~/utils/activity'

// Mode-aware nav pills — CLIENT: Проекты/Заявки/Заказы/Отзывы, CONTRACTOR:
// Предложения/Заказы/Услуги/Отзывы (Navigation split v2: пункт "Заявки"
// убран из CONTRACTOR — дублировал назначение логотипа, см. utils/
// userMode.ts). Только реальные
// routes (см. utils/userMode.ts getUserModeNavItems) — "Работы" сознательно
// не добавлен как отдельный global пункт: в приложении нет project-agnostic
// списка работ (Работы всегда открываются внутри конкретного проекта через
// ProjectNavigation), а секция 22/весь текст задания явно против
// выдумывания несуществующих destinations. Тот же визуальный паттерн pill-
// табов, что и ProjectNavigation.vue (переиспользуем стиль, не компонент —
// разный источник активного состояния: там route project-id, здесь чистый
// route.path match).
//
// Используется в двух местах (не дублируя сам компонент): AppHeader.vue
// (Dashboard, /marketplace/offers, /marketplace/contractor, /orders,
// /reviews — все теперь через layout:'app', см. "Header consistency v2":
// offers.vue/contractor.vue раньше рисовали свой back-link "← Биржа заявок"
// вместо логотипа, убрано) + mobile-global-row в Builder/Work Builder) и
// напрямую в marketplace/requests/[id].vue, marketplace/contractors/[id].vue
// (detail-страницы вне 4 основных разделов кабинета мастера, пока не
// используют layout:'app') — единственный источник вёрстки для этой
// навигации в обоих случаях.
const { mode } = useUserMode()
const { isAuthenticated, isAdmin } = useAuth()
const route = useRoute()
const { t } = useI18n()

const items = computed(() => getUserModeNavItems(mode.value))

// Значки «что нового» (composables/useActivity.ts; опрос запускает app.vue):
// клиенту — новые отклики на «Мои заказы», мастеру — принятые отклики на
// «Мои работы».
const { summary } = useActivity()
function badgeFor(to: string): string | null {
  if (to === '/my-requests') return badgeLabel(summary.value.newOffers)
  if (to === '/marketplace/offers') return badgeLabel(summary.value.acceptedOffers)
  return null
}

function isActive(to: string): boolean {
  return to === '/marketplace' ? route.path === '/marketplace' : route.path.startsWith(to)
}

// UI/UX refinement: на узких экранах (360-414px) 4-5 пунктов не помещаются
// в видимую ширину строки — .mode-nav скроллится (overflow-x:auto), но при
// заходе НАПРЯМУЮ на route в хвосте списка (например /reviews) активная
// вкладка могла остаться за пределами видимой области без какой-либо
// прокрутки (scrollLeft всегда стартует в 0) — пользователь не видел,
// какой раздел сейчас активен. Прокручиваем активный таб в видимую зону
// сами, без изменения самой навигации/routes.
const navRef = ref<HTMLElement | null>(null)

function scrollActiveIntoView() {
  const active = navRef.value?.querySelector('.mode-nav__tab--active')
  active?.scrollIntoView({ behavior: 'auto', inline: 'nearest', block: 'nearest' })
}

onMounted(scrollActiveIntoView)
watch(() => route.path, () => nextTick(scrollActiveIntoView))
</script>

<template>
  <!-- Гость: User Mode отсутствует (см. задание "Public Marketplace v1",
       секция 19), а все пункты кроме "Биржа" ведут на auth-gated страницы —
       показывать эту навигацию неавторизованному пользователю было бы
       обманчиво (см. секция 18: "не как будто пользователь авторизован"). -->
  <!-- Админ: аккаунт только для управления — клиентских/мастерских
       вкладок у него нет нигде, вход в админку — через меню профиля. -->
  <nav v-if="isAuthenticated && !isAdmin" ref="navRef" class="mode-nav" :aria-label="t('navigation.modeNavAriaLabel')">
    <NuxtLink
      v-for="item in items"
      :key="item.to"
      :to="item.to"
      class="mode-nav__tab"
      :class="{ 'mode-nav__tab--active': isActive(item.to) }"
    >
      <UiIcon :name="item.icon" :size="16" />
      {{ t(item.labelKey) }}
      <span v-if="badgeFor(item.to)" class="mode-nav__badge" :aria-label="t('activity.badgeAria', { count: badgeFor(item.to) })">{{ badgeFor(item.to) }}</span>
    </NuxtLink>
  </nav>
</template>

<style scoped>
.mode-nav__badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--color-primary);
  color: #fff;
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
  animation: mode-nav-badge-pop 0.25s ease-out;
}

@keyframes mode-nav-badge-pop {
  from { transform: scale(0.4); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}

.mode-nav {
  display: flex;
  gap: var(--space-2);
  overflow-x: auto;
  scrollbar-width: none;
}

.mode-nav::-webkit-scrollbar {
  display: none;
}

.mode-nav__tab {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  height: 32px;
  padding: 0 var(--space-3);
  border-radius: 999px;
  font-size: var(--font-small-size);
  font-weight: 500;
  color: var(--color-text-secondary);
  text-decoration: none;
  white-space: nowrap;
}

.mode-nav__tab:hover {
  background: var(--color-surface-subtle);
  color: var(--color-text);
}

.mode-nav__tab--active {
  background: var(--color-primary);
  color: #fff;
}

.mode-nav__tab--active .mode-nav__badge {
  background: #fff;
  color: var(--color-primary);
}
</style>
