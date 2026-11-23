<script setup lang="ts">
// Детали заявки для мастера (и владельца) на /marketplace/requests/{id}:
// объект, когда начать, материалы, сколько откликов, комментарий клиента и
// фото. Только поля публичного ответа (см. api/types.ts PublicRequestExtras).
// Пустые значения у старых заявок (до migration 012) просто не выводим.
import type { PublicRequestExtras } from '~/api/types'
import { materialsLabel, requestObjectSummary, startPreferenceLabel } from '~/utils/requestDetails'

const props = defineProps<{ request: PublicRequestExtras }>()

const { t } = useI18n()

const objectSummary = computed(() => requestObjectSummary(props.request.objectType, props.request.roomName, t))

const facts = computed(() => {
  const list: { label: string, value: string }[] = []
  if (objectSummary.value) list.push({ label: t('requestDetails.objectLabel'), value: objectSummary.value })
  if (props.request.startPreference) list.push({ label: t('requestDetails.startLabel'), value: startPreferenceLabel(props.request.startPreference, t) })
  if (props.request.materials) list.push({ label: t('requestDetails.materialsLabel'), value: materialsLabel(props.request.materials, t) })
  list.push({
    label: t('requestDetails.offersLabel'),
    value: props.request.offersCount > 0
      ? t('requestDetails.offersCount', { count: props.request.offersCount }, props.request.offersCount)
      : t('requestDetails.noOffers'),
  })
  return list
})
</script>

<template>
  <section class="request-info">
    <dl class="request-info__facts">
      <div v-for="fact in facts" :key="fact.label" class="request-info__fact">
        <dt class="text-caption text-muted">
          {{ fact.label }}
        </dt>
        <dd>{{ fact.value }}</dd>
      </div>
    </dl>

    <div v-if="request.description" class="request-info__block">
      <p class="text-caption text-muted">
        {{ t('requestDetails.descriptionLabel') }}
      </p>
      <p class="request-info__description">
        {{ request.description }}
      </p>
    </div>

    <div v-if="request.photos.length" class="request-info__block">
      <p class="text-caption text-muted">
        {{ t('requestDetails.photosLabel') }}
      </p>
      <div class="request-info__photos">
        <a
          v-for="(url, index) in request.photos"
          :key="url"
          :href="url"
          target="_blank"
          rel="noopener"
          class="request-info__photo"
        >
          <img :src="url" :alt="t('requestDetails.photoAlt', { n: index + 1 })" loading="lazy">
        </a>
      </div>
    </div>
  </section>
</template>

<style scoped>
.request-info {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  padding: var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card-lg);
  background: var(--color-surface);
}

.request-info__facts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-3);
  margin: 0;
}

.request-info__fact {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.request-info__fact dd {
  margin: 0;
  font-weight: 600;
  color: var(--color-text);
  overflow-wrap: break-word;
}

.request-info__block {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.request-info__block > p {
  margin: 0;
}

.request-info__description {
  white-space: pre-line;
  overflow-wrap: break-word;
  color: var(--color-text);
}

.request-info__photos {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
  gap: var(--space-2);
}

.request-info__photo {
  display: block;
  aspect-ratio: 1;
  border-radius: var(--radius-card-lg);
  overflow: hidden;
  border: 1px solid var(--color-border);
  background: var(--color-surface-subtle);
}

.request-info__photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

@media (min-width: 768px) {
  .request-info__facts {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }

  .request-info__photos {
    grid-template-columns: repeat(auto-fill, minmax(128px, 1fr));
  }
}
</style>
