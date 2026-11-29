<script setup lang="ts">
// «Контакты»: почта поддержки и владелец сервиса (useSiteInfo — из
// настроек выкатки). Пустая почта показывается заглушкой, без ссылки.
definePageMeta({ layout: 'app', publicPage: true })

const { t } = useI18n()
const { values, supportEmail } = useSiteInfo()

usePageSeo({ title: () => t('siteInfo.contactsTitle'), description: () => t('seo.contactsDescription') })
</script>

<template>
  <main class="contacts-page">
    <h1 class="text-h1">
      {{ t('siteInfo.contactsTitle') }}
    </h1>
    <p class="contacts-page__intro">
      {{ t('siteInfo.contactsIntro') }}
    </p>

    <section class="contacts-page__card">
      <p class="text-caption text-muted">
        {{ t('siteInfo.emailLabel') }}
      </p>
      <a v-if="supportEmail" :href="`mailto:${supportEmail}`" class="contacts-page__email">{{ supportEmail }}</a>
      <p v-else class="contacts-page__email contacts-page__email--empty">
        {{ values.email }}
      </p>
      <p class="text-caption text-muted">
        {{ t('siteInfo.emailHint') }}
      </p>
    </section>

    <section class="contacts-page__card">
      <p class="text-caption text-muted">
        {{ t('siteInfo.operatorLabel') }}
      </p>
      <p class="contacts-page__operator">
        {{ values.operator }}
      </p>
      <p class="text-secondary">
        {{ values.details }}
      </p>
    </section>

    <p class="contacts-page__links">
      <NuxtLink to="/help">
        {{ t('footer.linkHelp') }}
      </NuxtLink>
      ·
      <NuxtLink to="/terms">
        {{ t('siteInfo.termsTitle') }}
      </NuxtLink>
      ·
      <NuxtLink to="/privacy">
        {{ t('siteInfo.privacyTitle') }}
      </NuxtLink>
    </p>
  </main>
</template>

<style scoped>
.contacts-page {
  max-width: 760px;
  margin: 0 auto;
  padding: var(--space-5) var(--space-4) var(--space-16);
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.contacts-page .text-h1,
.contacts-page p {
  margin: 0;
}

.contacts-page__intro {
  font-size: var(--font-body-lg-size);
  color: var(--color-text-secondary);
}

.contacts-page__card {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  padding: var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card-lg);
  background: var(--color-surface);
}

.contacts-page__email {
  font-size: var(--font-h3-size);
  font-weight: 600;
  color: var(--color-primary);
  text-decoration: none;
  overflow-wrap: anywhere;
}

.contacts-page__email--empty {
  color: var(--color-text-muted);
}

.contacts-page__operator {
  font-weight: 600;
}

.contacts-page__links {
  color: var(--color-text-muted);
}

.contacts-page__links a {
  color: var(--color-primary);
  text-decoration: none;
}

@media (min-width: 1024px) {
  .contacts-page {
    padding-top: var(--space-8);
  }
}
</style>
