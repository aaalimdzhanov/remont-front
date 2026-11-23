<script setup lang="ts">
// Карточка «Мои работы» (мастер): работа, цена отклика, этап сделки и что
// дальше (см. utils/masterDeals.ts). Вся карточка ведёт на заказ, если
// клиент выбрал отклик, иначе на заявку. Отозвать можно только отправленный
// отклик — отдельной кнопкой, чтобы не срабатывала ссылка карточки.
import type { MasterDeal } from '~/utils/masterDeals'

// isNew — отклик приняли, а мастер ещё не видел (api/activity.ts).
const props = defineProps<{ deal: MasterDeal, title: string | null, busy: boolean, isNew?: boolean }>()
const emit = defineEmits<{ withdraw: [] }>()

const { t, locale } = useI18n()

const ctaText = computed(() => t(`works.cta.${props.deal.stage}`))
</script>

<template>
  <NuxtLink :to="deal.to" class="master-deal" :class="{ 'master-deal--busy': busy, 'master-deal--muted': !deal.active, 'master-deal--new': isNew }">
    <p v-if="isNew" class="master-deal__new">
      <UiIcon name="check" :size="14" />
      {{ t('works.acceptedNew') }}
    </p>
    <div class="master-deal__head">
      <div class="master-deal__info">
        <p class="master-deal__title">
          {{ title ?? t('works.untitled') }}
        </p>
        <p class="master-deal__price">
          {{ formatPrice(deal.order?.price ?? deal.offer.price, locale, t('common.currency')) }}
        </p>
      </div>
      <span class="master-deal__status" :class="`master-deal__status--${deal.stage}`">
        {{ t(`works.stage.${deal.stage}`) }}
      </span>
    </div>

    <p class="text-caption text-muted master-deal__date">
      {{ t('works.sentAt', { date: formatMarketplaceDate(deal.offer.createdAt, locale) }) }}
    </p>

    <div class="master-deal__foot">
      <button
        v-if="deal.stage === 'sent'"
        type="button"
        class="btn btn-ghost btn-sm"
        :disabled="busy"
        @click.prevent.stop="emit('withdraw')"
      >
        {{ t('works.withdraw') }}
      </button>
      <span class="btn btn-sm master-deal__cta" :class="deal.stage === 'chosen' ? 'btn-primary' : 'btn-secondary'">
        {{ ctaText }}
      </span>
    </div>
  </NuxtLink>
</template>

<style scoped>
.master-deal {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-surface);
  text-decoration: none;
  color: inherit;
}

.master-deal:hover {
  border-color: var(--color-border-strong);
}

.master-deal--busy {
  opacity: 0.6;
  pointer-events: none;
}

.master-deal__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-3);
}

.master-deal__info {
  min-width: 0;
}

.master-deal__title,
.master-deal__price,
.master-deal__date {
  margin: 0;
}

.master-deal__title {
  font-weight: 600;
  color: var(--color-text);
  overflow-wrap: break-word;
}

.master-deal--muted .master-deal__title {
  color: var(--color-text-secondary);
}

.master-deal__price {
  font-size: var(--font-body-lg-size);
  font-weight: 600;
  color: var(--color-text);
}

.master-deal__status {
  flex-shrink: 0;
  padding: 2px var(--space-2);
  border-radius: 999px;
  font-size: var(--font-caption-size);
  font-weight: 600;
  white-space: nowrap;
}

/* Оранжевый — нужен ваш ход (вас выбрали: позвоните клиенту), зелёный —
   работа идёт или сделана, серый — ожидание или конец. */
.master-deal__status--sent { color: var(--color-text-secondary); background: var(--color-surface-subtle); }
.master-deal__status--chosen { color: var(--color-primary-hover); background: var(--color-primary-subtle); }
.master-deal__status--in_progress,
.master-deal__status--completed { color: var(--color-success); background: var(--color-success-subtle); }
.master-deal__status--cancelled,
.master-deal__status--not_chosen,
.master-deal__status--withdrawn { color: var(--color-text-muted); background: var(--color-surface-subtle); }

.master-deal__foot {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: var(--space-2);
}

.master-deal.master-deal--new {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 1px var(--color-primary);
}

.master-deal__new {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  align-self: flex-start;
  margin: 0;
  padding: 2px var(--space-2);
  border-radius: 999px;
  background: var(--color-primary);
  color: #fff;
  font-size: var(--font-caption-size);
  font-weight: 600;
}
</style>
