<script setup lang="ts">
// «Мои работы» (мастер, 2026-11): раньше «Предложения» — список откликов, а
// заказы по ним жили отдельно в «Заказах». Теперь одна карточка на отклик с
// этапом всей сделки: отклик отправлен → вас выбрали → в работе →
// выполнено (utils/masterDeals.ts, MasterDealCard.vue). Route прежний.
// Название работы — из публичной заявки (loadRequestTitle), у отклика его
// нет.
import { markMyOffersSeen } from '~/api/activity'
import { buildMasterDeals } from '~/utils/masterDeals'

definePageMeta({ middleware: 'auth', layout: 'app' })

const { t } = useI18n()
useHead({ title: computed(() => t('works.title')) })

const { myOffers, myOffersLoading, myOffersError, requestTitleCache, offerActionId, offerActionError, loadMyOffers, loadRequestTitle, setOfferStatus } = useMarketplace()
const { orders, fetchOrders } = useOrders()

// Принятые отклики, о которых мастер ещё не знал (api/activity.ts):
// подсвечиваем их и ставим наверх. Отметку «видел» ставим при заходе.
const newlyAccepted = ref<Set<string>>(new Set())
const { refresh: refreshActivity } = useActivity()

async function markSeen() {
  try {
    newlyAccepted.value = new Set(await markMyOffersSeen())
    void refreshActivity()
  } catch {
    // Без профиля мастера или при ошибке — просто без подсветки.
  }
}

async function load() {
  await Promise.all([loadMyOffers(), fetchOrders(), markSeen()])
  for (const offer of myOffers.value) void loadRequestTitle(offer.marketplaceRequestId)
}

onMounted(() => {
  void load()
})

const deals = computed(() => buildMasterDeals(myOffers.value, orders.value))

type WorksTab = 'active' | 'finished'
const activeTab = ref<WorksTab>('active')
const TABS: { id: WorksTab, labelKey: string }[] = [
  { id: 'active', labelKey: 'works.tabActive' },
  { id: 'finished', labelKey: 'works.tabFinished' },
]
const filteredDeals = computed(() => deals.value
  .filter(d => (activeTab.value === 'active' ? d.active : !d.active))
  .map((deal, index) => ({ deal, index }))
  .sort((a, b) => Number(newlyAccepted.value.has(b.deal.offer.id)) - Number(newlyAccepted.value.has(a.deal.offer.id)) || a.index - b.index)
  .map(({ deal }) => deal))
const countIn = (tab: WorksTab) => deals.value.filter(d => (tab === 'active' ? d.active : !d.active)).length

function titleFor(marketplaceRequestId: string): string | null {
  return requestTitleCache.value[marketplaceRequestId]?.workType ?? null
}

async function handleWithdraw(offerId: string) {
  await setOfferStatus(offerId, 'withdrawn')
}
</script>

<template>
  <main class="my-offers-page">
    <h1 class="text-h1 my-offers-page__title">
      {{ t('works.title') }}
    </h1>

    <nav class="my-offers-page__tabs" :aria-label="t('works.title')">
      <button
        v-for="tab in TABS"
        :key="tab.id"
        type="button"
        class="my-offers-page__tab"
        :class="{ 'my-offers-page__tab--active': activeTab === tab.id }"
        :aria-current="activeTab === tab.id ? 'page' : undefined"
        @click="activeTab = tab.id"
      >
        {{ t(tab.labelKey) }}
        <span v-if="countIn(tab.id) > 0" class="my-offers-page__tab-count">{{ countIn(tab.id) }}</span>
      </button>
    </nav>

    <div v-if="myOffersLoading" class="my-offers-page__skeletons">
      <div v-for="n in 3" :key="n" class="my-offers-page__skeleton" />
    </div>

    <div v-else-if="myOffersError" class="my-offers-page__state">
      <p class="text-secondary">
        {{ t('offers.loadError') }}
      </p>
      <button type="button" class="btn btn-secondary" @click="load">
        {{ t('common.retry') }}
      </button>
    </div>

    <div v-else-if="deals.length === 0" class="my-offers-page__empty">
      <p class="text-secondary">
        {{ t('works.empty') }}
      </p>
      <NuxtLink :to="{ path: '/marketplace', query: { tab: 'requests' } }" class="btn btn-primary">
        {{ t('works.emptyCta') }}
      </NuxtLink>
    </div>

    <p v-else-if="filteredDeals.length === 0" class="text-secondary my-offers-page__empty">
      {{ t(activeTab === 'active' ? 'works.noneActive' : 'works.noneFinished') }}
    </p>

    <div v-else class="my-offers-page__list">
      <p v-if="offerActionError" class="my-offers-page__error">
        {{ offerActionError.message }}
      </p>
      <MarketplaceMasterDealCard
        v-for="deal in filteredDeals"
        :key="deal.offer.id"
        :deal="deal"
        :title="titleFor(deal.offer.marketplaceRequestId)"
        :busy="offerActionId === deal.offer.id"
        :is-new="newlyAccepted.has(deal.offer.id)"
        @withdraw="handleWithdraw(deal.offer.id)"
      />
    </div>
  </main>
</template>

<style scoped>
.my-offers-page {
  max-width: 640px;
  margin: 0 auto;
  padding: var(--space-5) var(--space-4) var(--space-16);
}

.my-offers-page__title {
  margin: 0 0 var(--space-5);
}

.my-offers-page__tabs {
  display: flex;
  gap: var(--space-2);
  margin-bottom: var(--space-4);
}

.my-offers-page__tab {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  height: 36px;
  padding: 0 var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: 999px;
  background: var(--color-surface);
  font-family: var(--font-family);
  font-size: var(--font-small-size);
  font-weight: 500;
  color: var(--color-text-secondary);
  cursor: pointer;
}

.my-offers-page__tab--active {
  border-color: var(--color-primary);
  background: var(--color-primary);
  color: #fff;
}

.my-offers-page__tab-count {
  min-width: 20px;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--color-surface-subtle);
  color: var(--color-text-secondary);
  font-size: var(--font-caption-size);
  line-height: 20px;
}

.my-offers-page__tab--active .my-offers-page__tab-count {
  background: rgb(255 255 255 / 0.25);
  color: #fff;
}

.my-offers-page__list {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.my-offers-page__skeletons {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.my-offers-page__skeleton {
  height: 100px;
  border-radius: var(--radius-card);
  background: var(--color-surface-subtle);
  animation: my-offers-page-pulse 1.4s ease-in-out infinite;
}

@keyframes my-offers-page-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}

.my-offers-page__state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-6);
  text-align: center;
  border: 1px dashed var(--color-border-strong);
  border-radius: var(--radius-card);
}

.my-offers-page__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-6);
  text-align: center;
  border: 1px dashed var(--color-border-strong);
  border-radius: var(--radius-card);
  background: var(--color-surface-subtle);
}

.my-offers-page__error {
  margin: 0;
  padding: var(--space-3);
  border-radius: var(--radius-input);
  background: var(--color-error-subtle);
  color: var(--color-error);
  font-size: var(--font-small-size);
}
</style>
