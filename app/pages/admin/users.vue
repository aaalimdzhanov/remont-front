<script setup lang="ts">
// /admin/users — пользователи: поиск по номеру, фильтр по блокировке,
// постранично (новые сверху). Блокировка — с необязательной причиной: все
// сессии пользователя отзываются сразу, вход и любые действия отвечают
// "аккаунт заблокирован", профиль мастера и заявки пропадают с сайта
// (ничего не удаляется). Админа заблокировать нельзя.
import type { AdminUser } from '~/api/adminTypes'
import type { ApiError } from '~/api/types'
import { adminErrorText } from '~/utils/adminCatalog'
import { BLOCK_REASON_MAX, adminPageInfo, adminUserBadges, canBlockUser, isValidBlockReason } from '~/utils/adminUsers'

definePageMeta({ middleware: 'admin', layout: 'admin' })

const { t, locale } = useI18n()
useHead({ title: computed(() => t('admin.nav.users')) })

const { filter, users, total, loading, loadError, load, setFilter, setPage, block, unblock } = useAdminUsers()

// ?blocked=true — переход с обзора ("Заблокированы: N").
const route = useRoute()
onMounted(() => {
  if (route.query.blocked === 'true' || route.query.blocked === 'false') void setFilter({ blocked: route.query.blocked === 'true' })
  else void load()
})

// Поиск по номеру — с паузой, чтобы не слать запрос на каждую цифру.
const phoneQuery = ref(filter.value.phone)
let searchTimer: ReturnType<typeof setTimeout> | null = null
watch(phoneQuery, (value) => {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => void setFilter({ phone: value }), 350)
})
onBeforeUnmount(() => {
  if (searchTimer) clearTimeout(searchTimer)
})

const STATUS_FILTERS: { value: boolean | null, key: string }[] = [
  { value: null, key: 'admin.users.filterAll' },
  { value: false, key: 'admin.users.filterActive' },
  { value: true, key: 'admin.users.filterBlocked' },
]

const page = computed(() => adminPageInfo(filter.value.offset, users.value.length, total.value, filter.value.limit))

const BADGE_CLASS: Record<string, string> = {
  blocked: 'admin-badge--error',
  admin: 'admin-badge--success',
  contractor: '',
  noPassword: 'admin-badge--warning',
  mustChangePassword: 'admin-badge--warning',
}

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat(locale.value === 'uz' ? 'uz-UZ' : 'ru-RU', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso))
}

function errorString(err: ApiError): string {
  const text = adminErrorText(err)
  return [text.key ? t(text.key) : '', text.detail].filter(Boolean).join(' ')
}

// ---- Блокировка ----
const blocking = ref<AdminUser | null>(null)
const blockReason = ref('')
const blockSaving = ref(false)
const blockError = ref<ApiError | null>(null)
const reasonInvalid = computed(() => !isValidBlockReason(blockReason.value))

function openBlock(u: AdminUser) {
  blocking.value = u
  blockReason.value = ''
  blockError.value = null
}

async function submitBlock() {
  if (!blocking.value || reasonInvalid.value) return
  blockSaving.value = true
  blockError.value = await block(blocking.value.id, blockReason.value)
  blockSaving.value = false
  if (!blockError.value) blocking.value = null
}

// ---- Разблокировка ----
const unblocking = ref<AdminUser | null>(null)
const unblockBusy = ref(false)
const listError = ref<string | null>(null)

async function confirmUnblock() {
  if (!unblocking.value) return
  unblockBusy.value = true
  const err = await unblock(unblocking.value.id)
  unblockBusy.value = false
  listError.value = err ? errorString(err) : null
  unblocking.value = null
}
</script>

<template>
  <div>
    <div class="admin-page__head">
      <div>
        <h1 class="text-h1 admin-page__title">
          {{ t('admin.nav.users') }}
        </h1>
        <p class="admin-page__lead text-small">
          {{ t('admin.users.lead') }}
        </p>
      </div>
    </div>

    <div class="admin-toolbar">
      <input
        v-model="phoneQuery"
        type="search"
        inputmode="tel"
        class="input"
        :placeholder="t('admin.users.searchPhone')"
        :aria-label="t('admin.users.searchPhone')"
      >
      <div class="users-filter" role="group" :aria-label="t('admin.users.filterLabel')">
        <button
          v-for="f in STATUS_FILTERS"
          :key="String(f.value)"
          type="button"
          class="users-filter__btn"
          :class="{ 'users-filter__btn--active': filter.blocked === f.value }"
          :aria-pressed="filter.blocked === f.value"
          @click="setFilter({ blocked: f.value })"
        >
          {{ t(f.key) }}
        </button>
      </div>
    </div>

    <p v-if="listError" class="admin-banner admin-banner--error text-small" role="alert">
      {{ listError }}
    </p>

    <div v-if="loadError" class="admin-state">
      <p>{{ loadError.message }}</p>
      <button type="button" class="btn btn-secondary" @click="load">
        {{ t('common.retry') }}
      </button>
    </div>
    <p v-else-if="loading && users.length === 0" class="admin-state">
      {{ t('common.loading') }}
    </p>
    <p v-else-if="users.length === 0" class="admin-state">
      {{ t('admin.common.empty') }}
    </p>

    <template v-else>
      <div class="admin-table-wrap" :class="{ 'users--stale': loading }">
        <table class="admin-table">
          <thead>
            <tr>
              <th>{{ t('admin.users.phone') }}</th>
              <th>{{ t('admin.fields.status') }}</th>
              <th>{{ t('admin.users.registered') }}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <tr v-for="u in users" :key="u.id" :class="{ 'admin-row--inactive': u.blocked }">
              <td>
                <span class="users__phone">{{ u.phone }}</span>
                <NuxtLink v-if="u.contractorId" :to="`/marketplace/contractors/${u.contractorId}`" class="admin-sub users__link">
                  {{ t('admin.users.contractorProfile') }}
                </NuxtLink>
              </td>
              <td>
                <span class="users__badges">
                  <span v-for="b in adminUserBadges(u)" :key="b" class="admin-badge" :class="BADGE_CLASS[b]">{{ t(`admin.users.badges.${b}`) }}</span>
                  <span v-if="adminUserBadges(u).length === 0" class="admin-badge admin-badge--success">{{ t('admin.users.badges.active') }}</span>
                </span>
                <span v-if="u.blocked && u.blockedAt" class="admin-sub">
                  {{ t('admin.users.blockedAt', { date: formatDate(u.blockedAt) }) }}<template v-if="u.blockedReason">: {{ u.blockedReason }}</template>
                </span>
              </td>
              <td class="users__date">
                {{ formatDate(u.createdAt) }}
              </td>
              <td class="admin-actions">
                <button v-if="canBlockUser(u)" type="button" class="btn btn-ghost btn-sm users__block" @click="openBlock(u)">
                  <UiIcon name="lock" :size="14" />
                  {{ t('admin.users.block') }}
                </button>
                <button v-else-if="u.blocked" type="button" class="btn btn-secondary btn-sm" @click="unblocking = u; listError = null">
                  {{ t('admin.users.unblock') }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="users-pager">
        <span class="text-small text-secondary">{{ t('admin.users.pageInfo', { from: page.from, to: page.to, total }) }}</span>
        <div class="users-pager__buttons">
          <button type="button" class="btn btn-secondary btn-sm" :disabled="!page.hasPrev || loading" @click="setPage(filter.offset - filter.limit)">
            ← {{ t('admin.users.prev') }}
          </button>
          <button type="button" class="btn btn-secondary btn-sm" :disabled="!page.hasNext || loading" @click="setPage(filter.offset + filter.limit)">
            {{ t('admin.users.next') }} →
          </button>
        </div>
      </div>
    </template>

    <AdminFormDialog
      :open="blocking !== null"
      :title="t('admin.users.blockTitle', { phone: blocking?.phone ?? '' })"
      :saving="blockSaving"
      :error="blockError"
      :submit-text="t('admin.users.block')"
      @submit="submitBlock"
      @close="blocking = null"
    >
      <p class="text-small text-secondary" style="margin: 0">
        {{ t('admin.users.blockConsequences') }}
      </p>
      <label class="field">
        <span class="field__label">{{ t('admin.users.reason') }}</span>
        <textarea v-model="blockReason" class="input" rows="3" :maxlength="BLOCK_REASON_MAX" />
        <span v-if="reasonInvalid" class="field__error">{{ t('admin.users.reasonTooLong', { max: BLOCK_REASON_MAX }) }}</span>
        <span v-else class="admin-form__hint">{{ t('admin.users.reasonHint') }}</span>
      </label>
    </AdminFormDialog>

    <UiConfirmDialog
      :open="unblocking !== null"
      :title="t('admin.users.unblockTitle')"
      :message="t('admin.users.unblockMessage', { phone: unblocking?.phone ?? '' })"
      :confirm-text="t('admin.users.unblock')"
      :confirm-disabled="unblockBusy"
      @confirm="confirmUnblock"
      @cancel="unblocking = null"
    />
  </div>
</template>

<style scoped>
.users-filter {
  display: flex;
  padding: 3px;
  gap: 3px;
  border-radius: var(--radius-input);
  background: var(--color-surface-subtle);
}

.users-filter__btn {
  padding: var(--space-1) var(--space-3);
  min-height: 36px;
  border: none;
  border-radius: calc(var(--radius-input) - 2px);
  background: transparent;
  font: inherit;
  font-size: var(--font-small-size);
  color: var(--color-text-secondary);
  cursor: pointer;
}

.users-filter__btn--active {
  background: var(--color-surface);
  color: var(--color-primary-hover);
  font-weight: 600;
  box-shadow: 0 1px 3px rgb(0 0 0 / 0.12);
}

.users--stale {
  opacity: 0.6;
}

.users__phone {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.users__link {
  color: var(--color-primary-hover);
}

.users__badges {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.users__date {
  white-space: nowrap;
}

.users__block {
  color: var(--color-error);
}

.users-pager {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  margin-top: var(--space-3);
}

.users-pager__buttons {
  display: flex;
  gap: var(--space-2);
}
</style>
