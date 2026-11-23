<script setup lang="ts">
// Единый header для authenticated-приложения (/projects, /projects/new) —
// не дублируется на каждой странице, живёт один раз в layouts/app.vue.
// Editor (/projects/{id}) использует свой EditorHeader, не этот.
//
// Mobile-first Dashboard (см. задание): убрана постоянная nav-ссылка
// "Проекты" (единственное направление и так открыто по умолчанию — see
// header reference: "[logo] ... [avatar]", без текстовых пунктов меню) и
// инлайн телефон/"Выйти" — теперь это ProfileMenu под аватаром.
//
// variant="header" — Header consistency: единый application header везде
// (/projects, /marketplace, /orders, /reviews, /projects/new) показывает
// ОДИН И ТОТ ЖЕ approved логотип, ishonchliusta-full.png, без текстового
// fallback (см. UiBrandLogo.vue). EditorHeader.vue (Builder desktop toolbar)
// по-прежнему использует variant="compact" (только знак) — там строка уже
// плотно занята полем имени/статусом сохранения/чипом локации, и это
// сознательное, задокументированное исключение (см. финальный отчёт задачи
// "Header consistency"), а не второй вариант логотипа для того же экрана.
//
// Mode-aware nav (AppModeNav, см. задание "User Mode v1") заменяет прежнюю
// одиночную иконку-ссылку на /marketplace: она была единственной точкой входа
// в Marketplace, но теперь та же цель (и её contractor-эквивалент "Заявки")
// уже входит в AppModeNav — держать обе означало бы две ссылки на один и тот
// же route рядом друг с другом. Этот компонент по-прежнему переиспользуется
// как единственный "глобальный" ряд и на Dashboard, и на mobile-версии
// Builder/Work Builder header'ов (EditorHeader.vue/WorkBuilderHeader.vue),
// поэтому mode-nav показывается everywhere этот header есть, без добавления
// второго отдельного header'а.
//
// AppLangSwitch (см. задание "Вынести переключатель языка RU/UZ из profile
// dropdown в общий глобальный Header") — рядом с AppProfileMenu, ДО него, в
// том же .app-header__actions ряду: виден и гостю (ProfileMenu для гостя
// показывает только Войти/Регистрация, язык должен работать независимо от
// auth), высота ряда не меняется (.app-header__top min-height:40px уже
// рассчитан на контент такого масштаба).
const route = useRoute()
</script>

<template>
  <header class="app-header">
    <!-- Один контейнер шириной --container (как у контента и футера):
         на телефоне логотип и действия в первой строке, меню — второй;
         с 1024px меню встаёт в ту же строку между ними. -->
    <div class="app-header__inner">
      <NuxtLink to="/marketplace" class="app-header__brand">
        <UiBrandLogo variant="header" />
      </NuxtLink>

      <AppModeNav class="app-header__mode-nav" />

      <div class="app-header__actions">
        <!-- Город — только на главной: фильтрует её «Заявки» и «Мастеров»
             (AppLocationSwitch / useMarketplaceCity). -->
        <AppLocationSwitch v-if="route.path === '/marketplace'" />
        <AppLangSwitch />
        <AppProfileMenu />
      </div>
    </div>
  </header>
</template>

<style scoped>
.app-header {
  flex-shrink: 0;
  padding: var(--space-2) var(--space-4);
  padding-top: max(var(--space-2), env(safe-area-inset-top));
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
}

.app-header__inner {
  display: flex;
  /* flex-wrap — для гостя на узком телефоне логотип + город + язык +
     «Войти» в одну строку не помещаются, а горизонтальный скролл запрещён:
     действия переносятся на вторую строку, ничего не обрезается. */
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2) var(--space-4);
  max-width: var(--container);
  margin: 0 auto;
}

.app-header__brand {
  order: 1;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  min-height: 40px;
  text-decoration: none;
  color: inherit;
}

.app-header__actions {
  order: 2;
  flex-shrink: 1;
  min-width: 0;
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

/* Телефон/планшет: меню — отдельной строкой на всю ширину. */
.app-header__mode-nav {
  order: 3;
  flex-basis: 100%;
  padding-bottom: 2px;
}

@media (min-width: 768px) {
  .app-header {
    padding: var(--space-3) var(--space-4);
    padding-top: max(var(--space-3), env(safe-area-inset-top));
  }
}

@media (min-width: 1024px) {
  .app-header__inner {
    flex-wrap: nowrap;
    gap: var(--space-6);
  }

  .app-header__mode-nav {
    order: 2;
    flex: 1 1 auto;
    flex-basis: auto;
    min-width: 0;
    padding-bottom: 0;
  }

  .app-header__actions {
    order: 3;
  }
}
</style>
