<script setup lang="ts">
// /admin/history — журнал изменений (admin_audit_log): кто, когда и что
// поменял, с полями "было → стало". Новые сверху, страницами по 50.
import { adminAuditChanges, adminAuditTitle, formatAdminAuditValue } from '~/utils/adminCatalog'

definePageMeta({ middleware: 'admin', layout: 'admin' })

const { t, locale } = useI18n()
useHead({ title: computed(() => t('admin.nav.history')) })

const { audit, auditLoading, auditHasMore, auditError, loadAudit, workTypeById, materialById } = useAdminCatalog()

const names = {
  workType: (id: string) => workTypeById.value.get(id)?.name,
  material: (id: string) => materialById.value.get(id)?.name,
}

onMounted(() => {
  void loadAudit()
})

const expanded = ref(new Set<string>())
function toggle(id: string) {
  const next = new Set(expanded.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  expanded.value = next
}

function formatTime(iso: string): string {
  return new Intl.DateTimeFormat(locale.value === 'uz' ? 'uz-UZ' : 'ru-RU', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso))
}

const ACTION_BADGE: Record<string, string> = {
  create: 'admin-badge--success',
  update: '',
  delete: 'admin-badge--error',
}
</script>

<template>
  <div>
    <div class="admin-page__head">
      <div>
        <h1 class="text-h1 admin-page__title">
          {{ t('admin.nav.history') }}
        </h1>
        <p class="admin-page__lead text-small">
          {{ t('admin.history.lead') }}
        </p>
      </div>
      <button type="button" class="btn btn-secondary" :disabled="auditLoading" @click="loadAudit()">
        <UiIcon name="refresh" :size="16" />
        {{ t('admin.history.refresh') }}
      </button>
    </div>

    <div v-if="auditError" class="admin-state">
      <p>{{ auditError.message }}</p>
      <button type="button" class="btn btn-secondary" @click="loadAudit()">
        {{ t('common.retry') }}
      </button>
    </div>
    <p v-else-if="auditLoading && audit.length === 0" class="admin-state">
      {{ t('common.loading') }}
    </p>
    <p v-else-if="audit.length === 0" class="admin-state">
      {{ t('admin.history.empty') }}
    </p>

    <ul v-else class="admin-history">
      <li v-for="entry in audit" :key="entry.id" class="admin-history__item">
        <button type="button" class="admin-history__head" :aria-expanded="expanded.has(entry.id)" @click="toggle(entry.id)">
          <span class="admin-badge" :class="ACTION_BADGE[entry.action]">{{ t(`admin.history.actions.${entry.action}`) }}</span>
          <span class="admin-history__what">
            {{ t(`admin.history.entities.${entry.entity}`) }}: <strong>{{ adminAuditTitle(entry, names) }}</strong>
          </span>
          <span class="admin-sub admin-history__meta">{{ formatTime(entry.createdAt) }} · {{ maskPhone(entry.adminPhone) }}</span>
        </button>
        <table v-if="expanded.has(entry.id)" class="admin-table admin-history__diff">
          <thead>
            <tr>
              <th>{{ t('admin.history.field') }}</th>
              <th>{{ t('admin.history.before') }}</th>
              <th>{{ t('admin.history.after') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="change in adminAuditChanges(entry.before, entry.after)" :key="change.field">
              <td><code class="admin-code">{{ change.field }}</code></td>
              <td class="admin-history__old">
                {{ formatAdminAuditValue(change.before) }}
              </td>
              <td class="admin-history__new">
                {{ formatAdminAuditValue(change.after) }}
              </td>
            </tr>
          </tbody>
        </table>
      </li>
    </ul>

    <div v-if="auditHasMore && audit.length > 0" class="admin-history__more">
      <button type="button" class="btn btn-secondary" :disabled="auditLoading" @click="loadAudit(true)">
        {{ auditLoading ? t('common.loading') : t('admin.history.more') }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.admin-history {
  margin: 0;
  padding: 0;
  list-style: none;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
  background: var(--color-surface);
  overflow: hidden;
}

.admin-history__item + .admin-history__item {
  border-top: 1px solid var(--color-border);
}

.admin-history__head {
  width: 100%;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-4);
  border: none;
  background: none;
  font: inherit;
  font-size: var(--font-small-size);
  color: var(--color-text);
  text-align: left;
  cursor: pointer;
}

.admin-history__head:hover {
  background: var(--color-surface-subtle);
}

.admin-history__what {
  flex: 1;
  min-width: 180px;
}

.admin-history__meta {
  display: inline;
}

.admin-history__diff {
  border-top: 1px solid var(--color-border);
}

.admin-history__old {
  color: var(--color-text-muted);
  text-decoration: line-through;
  word-break: break-word;
}

.admin-history__new {
  word-break: break-word;
}

.admin-history__more {
  display: flex;
  justify-content: center;
  margin-top: var(--space-4);
}
</style>
