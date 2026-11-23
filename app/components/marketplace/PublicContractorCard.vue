<script setup lang="ts">
// Компактная карточка мастера для секции "Мастера на платформе" публичного
// /marketplace (см. задание "Public Marketplace — Мастера на платформе v1").
// Только реальные поля PublicContractorProfile (см. api/types.ts — тот же
// тип, что и /marketplace/contractors/[id].vue уже использует): никогда
// phone/user_id/status/timestamps, backend их для этого DTO вообще не
// возвращает (см. public_contractor_handler.go toPublicContractorResponse).
//
// Переиспользование, а не новая система:
//   - contractorDisplayName/contractorDescription — те же функции, что уже
//     использует OrderContractorCard.vue (см. utils/order.ts); принимают
//     {id,name,description}, а PublicContractorProfile — структурный
//     надмножество этого набора полей, поэтому переиспользуются напрямую,
//     без дублирования fallback-логики ("Мастер", пустое описание -> null);
//   - ReviewRatingStars + contractorRatingLabel/reviewsCountLabel — та же
//     звёздная система и те же подписи, что уже показывает публичный
//     профиль мастера (contractors/[id].vue) и OrderContractorCard.vue;
//   - formatPriceRange (через contractorCardPriceLabel) — тот же
//     форматтер цены, что и везде в Marketplace;
//   - avatar — MarketplaceContractorAvatar.vue (Contractor Profile Photo v1):
//     тот же переиспользуемый круг-плейсхолдер/фото, что и на
//     contractor.vue/contractors/[id].vue, а не новый letter-avatar,
//     которого в проекте нет. OrderContractorCard.vue photo не показывает —
//     OrderContractorSummaryDto не содержит profile_photo_url (не тот DTO).
//
// Вся карточка — один NuxtLink (см. задание, секция 17: "не вкладывать
// button внутрь link") — визуальная "кнопка" ниже это <span class="btn">,
// тот же приём, что уже использует OpenRequestCard.vue для "Подробнее".
import { contractorDescription, contractorDisplayName } from '~/utils/order'
import { contractorCardPriceLabel, contractorServicesLabel, formatLocation } from '~/utils/marketplace'
import type { PublicContractorProfile } from '~/api/types'

// own — это профиль того, кто смотрит: карточка выделена и помечена «Это
// вы», чтобы мастер видел, как его профиль выглядит для клиентов.
const props = defineProps<{ contractor: PublicContractorProfile, own?: boolean }>()

const { t, locale } = useI18n()

const description = computed(() => contractorDescription(props.contractor))
const servicesLabel = computed(() => contractorServicesLabel(props.contractor.services))
const priceLabel = computed(() => contractorCardPriceLabel(props.contractor.services, t, locale.value, t('common.currency')))
const locationLabel = computed(() => formatLocation(props.contractor.location, locale.value))
</script>

<template>
  <NuxtLink :to="`/marketplace/contractors/${contractor.id}`" class="public-contractor-card" :class="{ 'public-contractor-card--own': own }">
    <div class="public-contractor-card__head">
      <MarketplaceContractorAvatar
        :photo-url="contractor.profilePhotoUrl"
        :name="contractorDisplayName(contractor, t)"
        :size="40"
        :icon-size="20"
      />
      <p class="public-contractor-card__name">
        {{ contractorDisplayName(contractor, t) }}
      </p>
      <span v-if="own" class="public-contractor-card__own">{{ t('marketplace.contractorIsYou') }}</span>
    </div>

    <div class="public-contractor-card__rating">
      <ReviewRatingStars :rating="contractor.rating" :size="14" />
      <span class="text-caption text-muted">
        {{ contractorRatingLabel(contractor.rating, contractor.reviewsCount, t) }}
        <template v-if="contractor.reviewsCount > 0">· {{ reviewsCountLabel(contractor.reviewsCount, t) }}</template>
      </span>
    </div>

    <p v-if="locationLabel" class="public-contractor-card__location">
      <UiIcon name="pin" :size="14" />
      {{ t('marketplace.workingIn', { location: locationLabel }) }}
    </p>

    <p v-if="description" class="public-contractor-card__description">
      {{ description }}
    </p>

    <p v-if="servicesLabel" class="text-caption text-muted public-contractor-card__services">
      {{ servicesLabel }}
    </p>

    <p v-if="priceLabel" class="public-contractor-card__price">
      {{ priceLabel }}
    </p>

    <span class="btn btn-secondary btn-sm public-contractor-card__cta">
      {{ t('contractors.viewProfile') }}
    </span>
  </NuxtLink>
</template>

<style scoped>
.public-contractor-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card-lg);
  background: var(--color-surface);
  text-decoration: none;
  color: inherit;
  transition: border-color var(--transition-fast), box-shadow var(--transition-fast);
}

.public-contractor-card--own {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 1px var(--color-primary);
}

.public-contractor-card__own {
  flex-shrink: 0;
  margin-left: auto;
  padding: 2px var(--space-2);
  border-radius: 999px;
  background: var(--color-primary-subtle);
  color: var(--color-primary-hover);
  font-size: var(--font-caption-size);
  font-weight: 600;
  white-space: nowrap;
}

.public-contractor-card:hover {
  border-color: var(--color-border-strong);
  box-shadow: var(--shadow-card);
}

.public-contractor-card__head {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.public-contractor-card__name {
  margin: 0;
  min-width: 0;
  font-weight: 600;
  font-size: var(--font-body-lg-size);
  color: var(--color-text);
  overflow-wrap: break-word;
  word-break: break-word;
}

.public-contractor-card__rating {
  display: flex;
  align-items: center;
  gap: var(--space-1);
}

.public-contractor-card__location {
  display: flex;
  align-items: center;
  gap: var(--space-1);
  margin: 0;
  overflow-wrap: break-word;
  word-break: break-word;
  color: var(--color-text-secondary);
  font-size: var(--font-small-size);
}

.public-contractor-card__location .icon {
  flex-shrink: 0;
  color: var(--color-text-muted);
}

/* line-clamp — карточка не должна растягиваться из-за длинного описания
   (см. задание, секция 13: "максимум 2-3 строки на mobile"). */
.public-contractor-card__description {
  margin: 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  color: var(--color-text-secondary);
  font-size: var(--font-small-size);
  line-height: var(--font-small-line);
}

.public-contractor-card__services {
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.public-contractor-card__price {
  margin: 0;
  font-weight: 600;
  font-size: var(--font-small-size);
  color: var(--color-text);
}

/* margin-top:auto — кнопка прижата к низу: в сетке карточки одной высоты,
   и кнопки соседних карточек стоят на одной линии. */
.public-contractor-card__cta {
  margin-top: auto;
  min-height: 44px;
  justify-content: center;
}
</style>
