<script setup lang="ts">
// Общая вёрстка текстовых страниц: соглашение, политика, «Как это
// работает», «Помощь». Тексты — content/*.ts, метки уже подставлены
// (useSiteInfo().fill). updated — дата редакции (ISO), для юридических
// документов.
import type { InfoDoc } from '~/content/types'
import { formatLongDate } from '~/utils/i18nFormat'

const props = defineProps<{ doc: InfoDoc, updated?: string, numbered?: boolean }>()

const { t, locale } = useI18n()

const updatedLabel = computed(() => {
  if (!props.updated) return null
  return t('siteInfo.updatedAt', { date: formatLongDate(new Date(`${props.updated}T00:00:00`), locale.value) })
})

useHead({ title: computed(() => props.doc.title) })
</script>

<template>
  <main class="info-doc">
    <header class="info-doc__header">
      <h1 class="text-h1">
        {{ doc.title }}
      </h1>
      <p v-if="updatedLabel" class="text-caption text-muted">
        {{ updatedLabel }}
      </p>
      <p v-if="doc.intro" class="info-doc__intro">
        {{ doc.intro }}
      </p>
    </header>

    <section v-for="section in doc.sections" :key="section.heading" class="info-doc__section">
      <h2 class="info-doc__heading">
        {{ section.heading }}
      </h2>
      <p v-for="(p, i) in section.paragraphs ?? []" :key="`p${i}`" class="info-doc__paragraph">
        {{ p }}
      </p>
      <component :is="numbered ? 'ol' : 'ul'" v-if="section.items?.length" class="info-doc__list">
        <li v-for="(item, i) in section.items" :key="`i${i}`">
          {{ item }}
        </li>
      </component>
    </section>

    <slot />
  </main>
</template>

<style scoped>
.info-doc {
  max-width: 760px;
  margin: 0 auto;
  padding: var(--space-5) var(--space-4) var(--space-16);
  color: var(--color-text);
}

.info-doc__header {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin-bottom: var(--space-6);
}

.info-doc__header .text-h1,
.info-doc__header p {
  margin: 0;
}

.info-doc__intro {
  font-size: var(--font-body-lg-size);
  line-height: 1.5;
  color: var(--color-text-secondary);
}

.info-doc__section {
  margin-bottom: var(--space-6);
}

.info-doc__heading {
  margin: 0 0 var(--space-2);
  font-size: var(--font-h3-size);
  line-height: var(--font-h3-line);
  font-weight: 600;
}

.info-doc__paragraph {
  margin: 0 0 var(--space-2);
  line-height: 1.6;
  color: var(--color-text-secondary);
  overflow-wrap: break-word;
}

.info-doc__list {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin: 0;
  padding-left: var(--space-5);
  line-height: 1.6;
  color: var(--color-text-secondary);
}

/* Явно: глобальный сброс (main.css) убирает маркеры списков. */
ul.info-doc__list {
  list-style: disc;
}

ol.info-doc__list {
  list-style: decimal;
}

.info-doc__list li {
  overflow-wrap: break-word;
  padding-left: var(--space-1);
}

.info-doc__list li::marker {
  color: var(--color-primary);
  font-weight: 600;
}

@media (min-width: 1024px) {
  .info-doc {
    padding-top: var(--space-8);
  }
}
</style>
