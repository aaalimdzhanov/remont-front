<script setup lang="ts">
// Карточка работы (Screen 6). Главное действие — кнопкой прямо на карточке,
// по этапу: «Найти мастера» → «Опубликовать заявку» → «Отклики мастеров» →
// «Открыть заказ». Ручных статусов работы больше нет (клиенты не понимали,
// зачем их менять): этап берётся из заявки и заказа. Удаление — иконкой.
import type { MarketplaceRequest, Order, QuantityMode, WorkUnit } from '~/api/types'

const props = defineProps<{
  title: string
  icon: 'wall' | 'layers' | 'grid' | 'ceiling' | 'bolt' | 'faucet' | 'door' | 'window' | 'hammer' | 'roller' | 'room'
  quantity: number
  unit: WorkUnit
  quantityMode: QuantityMode
  deleting: boolean
  // Guest Work Builder — у работы нет заявок, блок этапа не показываем.
  guest?: boolean
  // undefined — ещё грузим; 'none' — заявки нет (404); объект — заявка
  // любого статуса.
  marketplaceRequest?: MarketplaceRequest | 'none'
  publishing?: boolean
  // Заказ закрытой заявки (резолвится снаружи), null — ещё не нашёлся.
  order?: Order | null
}>()

const emit = defineEmits<{
  'delete': []
  'find-contractor': []
  'view-marketplace-request': [requestId: string]
  'view-order': [orderId: string]
  'publish-request': []
}>()

const { t } = useI18n()

const confirmOpen = ref(false)

function handleDeleteConfirm() {
  confirmOpen.value = false
  emit('delete')
}

const sourceHint = computed(() => t(props.quantityMode === 'automatic' ? 'builder.workBuilder.sourceAuto' : 'builder.workBuilder.sourceManual'))

type Stage = 'loading' | 'none' | 'draft' | 'open' | 'order' | 'closed'

// 'cancelled' — заявку можно разместить заново, как будто её нет.
const stage = computed<Stage>(() => {
  const request = props.marketplaceRequest
  if (request === undefined) return 'loading'
  if (request === 'none' || request.status === 'cancelled') return 'none'
  if (request.status === 'draft') return 'draft'
  if (request.status === 'open') return 'open'
  return props.order ? 'order' : 'closed'
})

const stageText = computed(() => {
  switch (stage.value) {
    case 'draft': return t('builder.workBuilder.stageDraft')
    case 'open': return t('builder.workBuilder.stageSearching')
    case 'order': return props.order ? orderStatusLabel(props.order.status, t) : ''
    case 'closed': return t('builder.workBuilder.stageOrderCreated')
    default: return ''
  }
})

function handleViewRequest() {
  if (typeof props.marketplaceRequest === 'object') emit('view-marketplace-request', props.marketplaceRequest.id)
}

function handleViewOrder() {
  if (props.order) emit('view-order', props.order.id)
}

function handlePublish() {
  if (!props.publishing) emit('publish-request')
}
</script>

<template>
  <div class="work-card" :class="{ 'work-card--busy': deleting }">
    <div class="work-card__main">
      <UiIcon :name="icon" :size="20" class="work-card__icon" />

      <div class="work-card__info">
        <p class="work-card__title">
          {{ title }}
        </p>
        <p class="text-caption text-muted">
          {{ formatQuantity(quantity, unit, t) }} · {{ sourceHint }}
        </p>
      </div>

      <button
        type="button"
        class="work-card__delete"
        :aria-label="t('builder.workBuilder.deleteWorkAriaLabel')"
        :disabled="deleting"
        @click="confirmOpen = true"
      >
        <UiIcon name="trash" :size="16" />
      </button>
    </div>

    <div v-if="!guest" class="work-card__stage">
      <p v-if="stage === 'loading'" class="text-caption text-muted work-card__stage-text">
        {{ t('builder.workBuilder.checkingRequest') }}
      </p>
      <p v-else-if="stageText" class="text-caption work-card__stage-text" :class="`work-card__stage-text--${stage}`">
        {{ stageText }}
      </p>

      <button v-if="stage === 'none'" type="button" class="btn btn-primary work-card__action" @click="emit('find-contractor')">
        <UiIcon name="store" :size="16" />
        {{ t('builder.workBuilder.findContractor') }}
      </button>
      <button v-else-if="stage === 'draft'" type="button" class="btn btn-primary work-card__action" :disabled="publishing" @click="handlePublish">
        {{ publishing ? t('builder.workBuilder.publishing') : t('builder.workBuilder.publishRequest') }}
      </button>
      <button v-else-if="stage === 'open'" type="button" class="btn btn-secondary work-card__action" @click="handleViewRequest">
        {{ t('builder.workBuilder.viewOffers') }}
      </button>
      <button v-else-if="stage === 'order'" type="button" class="btn btn-secondary work-card__action" @click="handleViewOrder">
        <UiIcon name="check" :size="16" />
        {{ t('builder.workBuilder.openOrder') }}
      </button>
    </div>

    <UiConfirmDialog
      :open="confirmOpen"
      :title="t('dialogs.deleteWork.title')"
      :message="t('dialogs.deleteWork.message', { title })"
      :confirm-text="t('common.delete')"
      danger
      @confirm="handleDeleteConfirm"
      @cancel="confirmOpen = false"
    />
  </div>
</template>

<style scoped>
.work-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-surface);
}

.work-card--busy {
  opacity: 0.6;
}

.work-card__main {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.work-card__icon {
  flex-shrink: 0;
  color: var(--color-primary);
}

.work-card__info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.work-card__title {
  margin: 0;
  font-weight: 500;
  color: var(--color-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.work-card__delete {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  margin: -12px -8px;
  border: none;
  background: none;
  border-radius: var(--radius-input);
  color: var(--color-text-muted);
  cursor: pointer;
}

.work-card__delete:hover {
  color: var(--color-error);
  background: var(--color-surface-subtle);
}

.work-card__stage {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--space-2) var(--space-3);
  padding-top: var(--space-3);
  border-top: 1px solid var(--color-border);
}

.work-card__stage-text {
  flex: 1 1 160px;
  margin: 0;
  color: var(--color-text-secondary);
}

.work-card__stage-text--open { color: var(--color-warning); }
.work-card__stage-text--order,
.work-card__stage-text--closed { color: var(--color-success); }

.work-card__action {
  flex: 0 0 auto;
  margin-left: auto;
}

@media (max-width: 479px) {
  .work-card__action {
    flex: 1 1 100%;
    justify-content: center;
  }
}
</style>
