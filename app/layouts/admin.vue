<!-- Layout раздела /admin: общий AppHeader, навигация по таблицам каталога
     (слева на desktop, горизонтальные вкладки на телефоне) и плашка
     статуса прайс-каталога — если он сломан, публичная смета отвечает 503,
     и админ должен видеть это на любой странице раздела.
     Общие стили таблиц/форм админки — здесь же, без scoped (все классы с
     префиксом admin-), чтобы не дублировать их в каждой странице. -->
<script setup lang="ts">
const { t } = useI18n()
const { status, loadCatalog } = useAdminCatalog()

const LINKS = [
  { to: '/admin', key: 'overview', icon: 'chart' },
  { to: '/admin/users', key: 'users', icon: 'user' },
  { to: '/admin/work-types', key: 'workTypes', icon: 'hammer' },
  { to: '/admin/materials', key: 'materials', icon: 'layers' },
  { to: '/admin/norms', key: 'norms', icon: 'roller' },
  { to: '/admin/estimate-works', key: 'estimateWorks', icon: 'list' },
  { to: '/admin/parameters', key: 'parameters', icon: 'calculator' },
  { to: '/admin/categories', key: 'categories', icon: 'folder' },
  { to: '/admin/banner', key: 'banner', icon: 'home' },
  { to: '/admin/slides', key: 'slides', icon: 'camera' },
  { to: '/admin/history', key: 'history', icon: 'undo' },
] as const

onMounted(() => {
  void loadCatalog()
})

useStableScrollbar()
</script>

<template>
  <div class="admin-shell">
    <AppHeader />
    <div class="admin-shell__body">
      <nav class="admin-nav" :aria-label="t('admin.nav.ariaLabel')">
        <p class="admin-nav__title text-caption text-muted">
          {{ t('admin.nav.title') }}
        </p>
        <NuxtLink
          v-for="link in LINKS"
          :key="link.to"
          :to="link.to"
          class="admin-nav__link"
          :exact-active-class="'admin-nav__link--active'"
        >
          <UiIcon :name="link.icon" :size="16" />
          {{ t(`admin.nav.${link.key}`) }}
        </NuxtLink>
      </nav>

      <main class="admin-shell__content">
        <div v-if="status && !status.valid" class="admin-banner admin-banner--error" role="alert">
          <UiIcon name="alert" :size="18" />
          <div>
            <p class="admin-banner__title">
              {{ t('admin.status.brokenTitle') }}
            </p>
            <p class="text-small">
              {{ t('admin.status.brokenText') }}
              <code v-if="status.problem" class="admin-code">{{ status.problem }}</code>
            </p>
          </div>
        </div>
        <slot />
      </main>
    </div>
  </div>
</template>

<style scoped>
.admin-shell {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--color-bg);
}

.admin-shell__body {
  flex: 1;
  width: 100%;
  max-width: 1280px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
}

.admin-shell__content {
  flex: 1;
  min-width: 0;
  padding: var(--space-4) var(--space-4) var(--space-16);
}

.admin-nav {
  display: flex;
  gap: var(--space-1);
  padding: var(--space-2) var(--space-4);
  overflow-x: auto;
  border-bottom: 1px solid var(--color-border);
  background: var(--color-surface);
  scrollbar-width: none;
}

.admin-nav__title {
  display: none;
}

.admin-nav__link {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-input);
  color: var(--color-text-secondary);
  font-size: var(--font-small-size);
  font-weight: 500;
  text-decoration: none;
  white-space: nowrap;
}

.admin-nav__link:hover {
  background: var(--color-surface-subtle);
  color: var(--color-text);
}

.admin-nav__link--active {
  background: var(--color-primary-subtle);
  color: var(--color-primary-hover);
}

@media (min-width: 900px) {
  .admin-shell__body {
    flex-direction: row;
  }

  .admin-nav {
    flex-direction: column;
    width: 220px;
    flex-shrink: 0;
    padding: var(--space-5) var(--space-3);
    border-bottom: none;
    background: transparent;
    overflow: visible;
  }

  .admin-nav__title {
    display: block;
    margin: 0 0 var(--space-2) var(--space-3);
  }

  .admin-shell__content {
    padding: var(--space-5) var(--space-5) var(--space-16) var(--space-3);
  }
}
</style>

<style>
/* ---- Общие стили страниц /admin (не scoped) ---- */
.admin-page__head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-3);
  margin-bottom: var(--space-4);
}

.admin-page__title {
  margin: 0;
}

.admin-page__lead {
  margin: var(--space-1) 0 0;
  max-width: 680px;
  color: var(--color-text-secondary);
}

.admin-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin-bottom: var(--space-3);
}

.admin-toolbar .input {
  width: auto;
  min-width: 180px;
  flex: 1 1 180px;
  max-width: 320px;
}

.admin-table-wrap {
  overflow-x: auto;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
  background: var(--color-surface);
}

.admin-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--font-small-size);
}

.admin-table th,
.admin-table td {
  padding: var(--space-2) var(--space-3);
  text-align: left;
  vertical-align: middle;
  border-bottom: 1px solid var(--color-border);
}

.admin-table th {
  font-weight: 600;
  color: var(--color-text-secondary);
  background: var(--color-surface-subtle);
  white-space: nowrap;
}

/* Первая колонка — название: на телефоне таблица скроллится по горизонтали,
   но название не должно сжиматься в столбик по слову. */
.admin-table td:first-child {
  min-width: 170px;
}

.admin-table tr:last-child td {
  border-bottom: none;
}

.admin-table tr.admin-row--inactive td {
  color: var(--color-text-muted);
}

.admin-table .admin-num {
  text-align: right;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.admin-table .admin-actions {
  text-align: right;
  white-space: nowrap;
}

.admin-table .admin-group-row td {
  background: var(--color-surface-subtle);
  font-weight: 600;
}

.admin-sub {
  display: block;
  color: var(--color-text-muted);
  font-size: var(--font-caption-size, 12px);
}

.admin-badge {
  display: inline-block;
  padding: 1px var(--space-2);
  border-radius: 999px;
  font-size: var(--font-caption-size, 12px);
  font-weight: 500;
  white-space: nowrap;
  background: var(--color-surface-subtle);
  color: var(--color-text-secondary);
}

.admin-badge--success {
  background: var(--color-success-subtle);
  color: var(--color-success);
}

.admin-badge--warning {
  background: var(--color-warning-subtle);
  color: var(--color-warning);
}

.admin-badge--error {
  background: var(--color-error-subtle);
  color: var(--color-error);
}

.admin-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.92em;
  padding: 0 4px;
  border-radius: 4px;
  background: var(--color-surface-subtle);
  word-break: break-word;
}

.admin-banner {
  display: flex;
  gap: var(--space-3);
  align-items: flex-start;
  padding: var(--space-3) var(--space-4);
  margin-bottom: var(--space-4);
  border-radius: var(--radius-panel);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
}

.admin-banner p {
  margin: 0;
}

.admin-banner--error {
  border-color: var(--color-error);
  background: var(--color-error-subtle);
  color: var(--color-error);
}

.admin-banner--error .text-small {
  color: var(--color-text);
}

.admin-banner--success {
  border-color: var(--color-success);
  background: var(--color-success-subtle);
}

.admin-banner__title {
  font-weight: 600;
}

.admin-state {
  padding: var(--space-6);
  text-align: center;
  color: var(--color-text-secondary);
  border: 1px dashed var(--color-border-strong);
  border-radius: var(--radius-card);
}

.admin-form {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.admin-form__row {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--space-3);
}

@media (min-width: 560px) {
  .admin-form__row {
    grid-template-columns: 1fr 1fr;
  }

  .admin-form__row--3 {
    grid-template-columns: 1fr 1fr 1fr;
  }
}

.admin-form__hint {
  margin: 4px 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-caption-size, 12px);
}

.admin-check {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--font-small-size);
  cursor: pointer;
}

.admin-check input {
  width: 18px;
  height: 18px;
  accent-color: var(--color-primary);
}
</style>
