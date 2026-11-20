<script setup lang="ts">
// /admin — обзор: работает ли смета, сколько записей в каталоге и что
// требует внимания (нет цены, работа анкеты без видов работ).
import { adminCatalogIssues } from '~/utils/adminCatalog'

definePageMeta({ middleware: 'admin', layout: 'admin' })

const { t } = useI18n()
useHead({ title: computed(() => t('admin.overview.title')) })

const { workTypes, materials, norms, estimateWorks, parameters, categories, status, loading, loadError, loadCatalog, refreshStatus } = useAdminCatalog()

const { stats, error: statsError, load: loadStats } = useAdminStats()

onMounted(() => {
  void refreshStatus()
  void loadStats()
})

const issues = computed(() => adminCatalogIssues({
  workTypes: workTypes.value,
  materials: materials.value,
  norms: norms.value,
  estimateWorks: estimateWorks.value,
}))
const issueCount = computed(() => issues.value.workTypesWithoutPrice.length
  + issues.value.materialsWithoutPrice.length + issues.value.surveyWorksWithoutTypes.length)

const cards = computed(() => [
  { to: '/admin/work-types', label: 'admin.nav.workTypes', value: workTypes.value.filter(w => w.isActive).length, total: workTypes.value.length },
  { to: '/admin/materials', label: 'admin.nav.materials', value: materials.value.filter(m => m.isActive).length, total: materials.value.length },
  { to: '/admin/norms', label: 'admin.nav.norms', value: norms.value.length, total: null },
  { to: '/admin/estimate-works', label: 'admin.nav.estimateWorks', value: estimateWorks.value.length, total: null },
  { to: '/admin/parameters', label: 'admin.nav.parameters', value: parameters.value.length, total: null },
  { to: '/admin/categories', label: 'admin.nav.categories', value: categories.value.filter(c => c.isActive).length, total: categories.value.length },
])
</script>

<template>
  <div>
    <div class="admin-page__head">
      <div>
        <h1 class="text-h1 admin-page__title">
          {{ t('admin.overview.title') }}
        </h1>
        <p class="admin-page__lead text-small">
          {{ t('admin.overview.lead') }}
        </p>
      </div>
    </div>

    <AdminStatsPanel v-if="stats" :stats="stats" />
    <p v-else-if="statsError" class="admin-banner admin-banner--error text-small">
      {{ t('admin.stats.loadError') }} {{ statsError.message }}
    </p>

    <h2 v-if="stats" class="text-h2 admin-overview__section-title">
      {{ t('admin.overview.catalogTitle') }}
    </h2>

    <div v-if="loadError" class="admin-state">
      <p>{{ loadError.message }}</p>
      <button type="button" class="btn btn-secondary" @click="loadCatalog(true)">
        {{ t('common.retry') }}
      </button>
    </div>
    <p v-else-if="loading && !status" class="admin-state">
      {{ t('common.loading') }}
    </p>

    <template v-else>
      <div v-if="status?.valid" class="admin-banner admin-banner--success">
        <UiIcon name="check" :size="18" />
        <div>
          <p class="admin-banner__title">
            {{ t('admin.status.okTitle') }}
          </p>
          <p class="text-small text-secondary">
            {{ t('admin.status.okText') }}
          </p>
        </div>
      </div>

      <div class="admin-overview__cards">
        <NuxtLink v-for="card in cards" :key="card.to" :to="card.to" class="admin-overview__card">
          <span class="text-small text-secondary">{{ t(card.label) }}</span>
          <span class="admin-overview__value">{{ card.value }}</span>
          <span v-if="card.total !== null && card.total !== card.value" class="admin-sub">
            {{ t('admin.overview.inactive', { count: card.total - card.value }) }}
          </span>
        </NuxtLink>
      </div>

      <section class="admin-overview__issues">
        <h2 class="text-h3">
          {{ t('admin.overview.issuesTitle') }}
        </h2>
        <p v-if="issueCount === 0" class="text-small text-secondary">
          {{ t('admin.overview.noIssues') }}
        </p>
        <ul v-else class="admin-overview__list">
          <li v-for="w in issues.workTypesWithoutPrice" :key="`w-${w.id}`">
            <span class="admin-badge admin-badge--warning">{{ t('admin.overview.noPrice') }}</span>
            <NuxtLink :to="{ path: '/admin/work-types', query: { q: w.name } }">
              {{ w.name }}
            </NuxtLink>
          </li>
          <li v-for="m in issues.materialsWithoutPrice" :key="`m-${m.id}`">
            <span class="admin-badge admin-badge--warning">{{ t('admin.overview.noPrice') }}</span>
            <NuxtLink :to="{ path: '/admin/materials', query: { q: m.name } }">
              {{ m.name }}
            </NuxtLink>
          </li>
          <li v-for="s in issues.surveyWorksWithoutTypes" :key="`s-${s}`">
            <span class="admin-badge">{{ t('admin.overview.noWorkTypes') }}</span>
            <NuxtLink to="/admin/estimate-works">
              {{ t(`admin.survey.${s}`) }}
            </NuxtLink>
          </li>
        </ul>
      </section>

      <p class="admin-form__hint">
        {{ t('admin.overview.howItWorks') }}
      </p>
    </template>
  </div>
</template>

<style scoped>
.admin-overview__section-title {
  margin: 0 0 var(--space-3);
}

.admin-overview__cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: var(--space-3);
  margin-bottom: var(--space-5);
}

.admin-overview__card {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
  background: var(--color-surface);
  color: var(--color-text);
  text-decoration: none;
}

.admin-overview__card:hover {
  border-color: var(--color-primary);
}

.admin-overview__value {
  font-size: 26px;
  line-height: 1.2;
  font-weight: 700;
}

.admin-overview__issues {
  margin-bottom: var(--space-5);
  padding: var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
  background: var(--color-surface);
}

.admin-overview__issues h2 {
  margin: 0 0 var(--space-2);
}

.admin-overview__list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  font-size: var(--font-small-size);
}

.admin-overview__list li {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.admin-overview__list a {
  color: var(--color-primary-hover);
}
</style>
