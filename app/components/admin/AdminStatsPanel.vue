<script setup lang="ts">
// Статистика на обзоре админки (GET /api/v1/admin/stats, считается на
// каждый запрос): пользователи, мастера, биржа по статусам и регистрации
// за 30 дней (дни — в часовом поясе backend, Asia/Tashkent).
import type { AdminStats } from '~/api/adminTypes'
import { registrationBars, sumCounts } from '~/utils/adminUsers'

const props = defineProps<{ stats: AdminStats }>()
const { t, locale } = useI18n()

const bars = computed(() => registrationBars(props.stats.registrationsByDay))
const registrations30 = computed(() => props.stats.registrationsByDay.reduce((a, d) => a + d.count, 0))

const tiles = computed(() => [
  { label: 'admin.stats.users', value: props.stats.users.total, sub: t('admin.stats.new7d', { count: props.stats.users.new7d }), to: '/admin/users' },
  { label: 'admin.stats.contractors', value: props.stats.contractors.total, sub: t('admin.stats.publiclyVisible', { count: props.stats.contractors.publiclyVisible }), to: null },
  { label: 'admin.stats.openRequests', value: props.stats.marketplace.requests.open ?? 0, sub: t('admin.stats.totalCount', { count: sumCounts(props.stats.marketplace.requests) }), to: null },
  { label: 'admin.stats.ordersInProgress', value: props.stats.marketplace.orders.in_progress ?? 0, sub: t('admin.stats.completedCount', { count: props.stats.marketplace.orders.completed ?? 0 }), to: null },
])

const GROUPS = [
  { key: 'requests', title: 'admin.stats.requests', statuses: ['draft', 'open', 'closed', 'cancelled'], label: 'status.request' },
  { key: 'offers', title: 'admin.stats.offers', statuses: ['pending', 'accepted', 'rejected', 'withdrawn'], label: 'status.offer' },
  { key: 'orders', title: 'admin.stats.orders', statuses: ['planned', 'in_progress', 'completed', 'cancelled'], label: 'status.order' },
] as const

const generated = computed(() => new Intl.DateTimeFormat(locale.value === 'uz' ? 'uz-UZ' : 'ru-RU', { timeStyle: 'short' }).format(new Date(props.stats.generatedAt)))
</script>

<template>
  <section class="stats" :aria-label="t('admin.stats.title')">
    <div class="stats__tiles">
      <component :is="tile.to ? 'NuxtLink' : 'div'" v-for="tile in tiles" :key="tile.label" :to="tile.to ?? undefined" class="stats__tile" :class="{ 'stats__tile--link': tile.to }">
        <span class="text-small text-secondary">{{ t(tile.label) }}</span>
        <span class="stats__value">{{ tile.value }}</span>
        <span class="admin-sub">{{ tile.sub }}</span>
      </component>
    </div>

    <div class="stats__row">
      <div class="stats__card stats__chart-card">
        <div class="stats__card-head">
          <h2 class="text-h3">
            {{ t('admin.stats.registrations') }}
          </h2>
          <span class="admin-sub">{{ t('admin.stats.registrationsSummary', { count: registrations30, day: stats.users.new24h }) }}</span>
        </div>
        <div class="stats__chart" role="img" :aria-label="t('admin.stats.registrationsAria', { count: registrations30 })">
          <div v-for="b in bars" :key="b.date" class="stats__bar-slot" :title="`${b.label}: ${b.count}`">
            <div class="stats__bar" :style="{ height: `${b.height}%` }" />
          </div>
        </div>
        <div class="stats__axis admin-sub">
          <span>{{ bars[0]?.label }}</span>
          <span>{{ bars[bars.length - 1]?.label }}</span>
        </div>
      </div>

      <div class="stats__card">
        <h2 class="text-h3">
          {{ t('admin.stats.users') }}
        </h2>
        <dl class="stats__list">
          <div><dt>{{ t('admin.stats.new24h') }}</dt><dd>{{ stats.users.new24h }}</dd></div>
          <div><dt>{{ t('admin.stats.new7dLabel') }}</dt><dd>{{ stats.users.new7d }}</dd></div>
          <div><dt>{{ t('admin.stats.new30d') }}</dt><dd>{{ stats.users.new30d }}</dd></div>
          <div><dt>{{ t('admin.stats.admins') }}</dt><dd>{{ stats.users.admins }}</dd></div>
          <div>
            <dt>{{ t('admin.stats.blocked') }}</dt>
            <dd><NuxtLink :to="{ path: '/admin/users', query: { blocked: 'true' } }">{{ stats.users.blocked }}</NuxtLink></dd>
          </div>
        </dl>
      </div>
    </div>

    <div class="stats__row stats__row--3">
      <div v-for="g in GROUPS" :key="g.key" class="stats__card">
        <h2 class="text-h3">
          {{ t(g.title) }}
        </h2>
        <dl class="stats__list">
          <div v-for="s in g.statuses" :key="s">
            <dt>{{ t(`${g.label}.${s}`) }}</dt>
            <dd>{{ stats.marketplace[g.key][s] ?? 0 }}</dd>
          </div>
        </dl>
      </div>
    </div>

    <p class="admin-sub">
      {{ t('admin.stats.footer', { reviews: stats.marketplace.reviews, time: generated }) }}
    </p>
  </section>
</template>

<style scoped>
.stats {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  margin-bottom: var(--space-5);
}

.stats__tiles {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
  gap: var(--space-3);
}

.stats__tile {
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

.stats__tile--link:hover {
  border-color: var(--color-primary);
}

.stats__value {
  font-size: 28px;
  line-height: 1.15;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.stats__row {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--space-3);
}

@media (min-width: 900px) {
  .stats__row {
    grid-template-columns: 2fr 1fr;
  }

  .stats__row--3 {
    grid-template-columns: repeat(3, 1fr);
  }
}

.stats__card {
  padding: var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
  background: var(--color-surface);
  min-width: 0;
}

.stats__card h2 {
  margin: 0 0 var(--space-2);
}

.stats__card-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-2);
}

.stats__chart {
  display: flex;
  align-items: flex-end;
  gap: 2px;
  height: 120px;
  margin-top: var(--space-2);
  border-bottom: 1px solid var(--color-border);
}

.stats__bar-slot {
  flex: 1;
  height: 100%;
  display: flex;
  align-items: flex-end;
}

.stats__bar {
  width: 100%;
  border-radius: 3px 3px 0 0;
  background: var(--color-primary);
  opacity: 0.85;
}

.stats__bar-slot:hover .stats__bar {
  opacity: 1;
}

.stats__axis {
  display: flex;
  justify-content: space-between;
  margin-top: 4px;
}

.stats__list {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  font-size: var(--font-small-size);
}

.stats__list div {
  display: flex;
  justify-content: space-between;
  gap: var(--space-3);
}

.stats__list dt {
  color: var(--color-text-secondary);
}

.stats__list dd {
  margin: 0;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.stats__list a {
  color: var(--color-primary-hover);
}
</style>
