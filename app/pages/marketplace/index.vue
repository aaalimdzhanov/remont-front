<script setup lang="ts">
import { marketplaceTabFromQuery, marketplaceTabQueryValue, marketplaceTabs, type MarketplaceTab } from '~/utils/marketplaceTabs'
// /marketplace — публичная биржа заявок. Public Marketplace v1: /marketplace
// не требует auth — гость видит обе вкладки без сессии (backend: GET
// /marketplace/requests/open и GET /contractors — оба публичные, см.
// api/marketplace.ts, api/contractor.ts). Onboarding-баннер/переключатель
// режима остаются authenticated-only ниже (isAuthenticated-гварды).
//
// "Биржа" restructure (UI/UX v3, см. финальный отчёт): страница раньше
// показывала ДВА визуально смешивающихся списка — "Открытые заявки"
// (заявки других клиентов, contractor-сценарий) и "Мои заявки" (свои же
// заявки, client-сценарий) — визуально почти неотличимые друг от друга,
// хотя это разные сущности. Теперь /marketplace = именно "биржа для
// мастера": единственный контент вкладки "Заявки" — открытые заявки,
// единообразные карточки (см. OpenRequestCard.vue). "Мои заявки" с этой
// страницы УБРАНЫ (не удалены как функциональность — см. ниже, "что не
// изменилось").
//
// Быстрый калькулятор (RenovationQuickEstimate.vue) — главный вход для
// гостей и клиентов: "сколько стоит мой ремонт" → вилка цены → "Найти
// мастера" (ведёт на вкладку "Мастера" этой же страницы, якорь
// #marketplace-sections). Заменил Builder Hero и карточку-ссылку на
// 5-шаговый wizard (оба удалены): конструктор теперь — необязательный шаг
// "уточнить смету" внутри калькулятора, а не входная дверь. Мастерам
// (contractor mode) калькулятор не показывается — им нужна лента заявок.
//
// Сразу под баннером — вкладки «Калькулятор» / «Заявки» / «Мастера»
// (utils/marketplaceTabs.ts): калькулятор — первая вкладка и вид по
// умолчанию, у мастера вкладок две. В самом низу, под содержимым вкладки, —
// компактный промо-слайдер (PromoSlider.vue): гостю и клиенту —
// конструктор, гостю ещё "Вы мастер?", мастеру — акции для мастеров.
//
// Что НЕ изменилось: сами composables/API/маршруты/бизнес-логика заявок,
// офферов, фильтров (только один новый client-side фильтр — city, см.
// utils/marketplace.ts RequestFilters, никакого нового backend-запроса).
// MyRequestCard.vue по-прежнему используется на /marketplace/requests/{id}
// (см. задачу "Marketplace request plan thumbnail"), MarketplaceBenefits.vue
// по-прежнему НЕ рендерится здесь (эта задача просила вернуть только
// slider, не весь прежний hero-блок). Своя заявка по-прежнему полностью
// управляема через /projects/{id}/works (там и создаётся — см.
// ProjectWorkCard.vue) и через прямую ссылку на /marketplace/requests/{id}:
// отдельного плоского cross-project route "все мои заявки" в архитектуре
// не существует — создавать новый ради этой задачи не стали (см. задание:
// "не создавать дубликат списка").
//
// layout:'app' — тот же общий AppHeader.vue, что и на /projects (Dashboard),
// вместо собственной шапки страницы — см. правку "Header consistency
// /projects vs /marketplace" из более ранней задачи этой сессии.
//
// SSR (публичная страница, главная сайта): сервер отдаёт баннер и
// содержимое открытой вкладки. Режим (вкладки) и город сервер знает из
// cookie (useUserMode, useMarketplaceCity). Всё, что зависит от входа
// (баннер онбординга, «Вы мастер?»), обновится после восстановления сессии.
definePageMeta({ layout: 'app', publicPage: true })

const { t, locale } = useI18n()
usePageSeo({ title: () => t('seo.homeTitle'), description: () => t('seo.homeDescription') })

const {
  openRequests, openRequestsLoading, openRequestsError, requestFilters,
  openRequestsTotal, hasMoreOpenRequests, openRequestsLoadingMore, openRequestsLoadMoreError,
  catalogCategories, catalogWorkTypes,
  contractor, loadContractor,
  loadOpenRequests, loadMoreOpenRequests, loadFilterCatalog, setRequestFilter, resetRequestFilters,
} = useMarketplace()
const { mode, isContractor } = useUserMode()
const promoAudienceValue = computed(() => promoAudience({ isAuthenticated: isAuthenticated.value, isContractor: isContractor.value }))
const { isAuthenticated, isInitialized, initialize } = useAuth()
// Баннер первого экрана: содержимое из админки; выключен админом — прежний
// заголовок страницы.
const { visible: heroBannerVisible, load: loadHeroBanner } = useHeroBanner()
// Публичный список мастеров (public GET /api/v1/contractors, см.
// usePublicContractor.ts) — независим от auth. НЕ путать с `contractor`
// выше (это СВОЙ профиль текущего пользователя, из useMarketplace()).
const { contractors, contractorsLoading, contractorsError, fetchContractors, retryContractors } = usePublicContractor()

const activeFilterCount = computed(() => countActiveRequestFilters(requestFilters.value))

// Фильтры (и город из шапки) применяет backend: при их смене — первая
// страница заново. Пауза — чтобы ввод количества не слал запрос на каждую
// цифру; одинаковые фильтры loadOpenRequests сам не перегружает.
let filtersTimer: ReturnType<typeof setTimeout> | undefined
watch(requestFilters, () => {
  clearTimeout(filtersTimer)
  filtersTimer = setTimeout(() => void loadOpenRequests(), 300)
}, { deep: true })
onBeforeUnmount(() => clearTimeout(filtersTimer))

// ---- Вкладки «Калькулятор» / «Заявки» / «Мастера» ----
// Состояние — query-параметр ?tab= (см. utils/marketplaceTabs.ts), не
// store. navigateTo({ replace:true }) на том же route меняет только query —
// Nuxt не перемонтирует страницу и не делает full reload.
const route = useRoute()
const tabs = computed(() => marketplaceTabs(isContractor.value))
const activeTab = computed<MarketplaceTab>(() => marketplaceTabFromQuery(route.query.tab, isContractor.value))

const TAB_LABEL_KEYS: Record<MarketplaceTab, string> = {
  calculator: 'marketplace.tabCalculator',
  requests: 'marketplace.tabRequests',
  masters: 'marketplace.tabContractors',
}

const TAB_ICONS = {
  calculator: 'calculator',
  requests: 'list',
  masters: 'hammer',
} as const satisfies Record<MarketplaceTab, string>

function setTab(tab: MarketplaceTab): Promise<void> {
  if (activeTab.value === tab) return Promise.resolve()
  const query = { ...route.query }
  const value = marketplaceTabQueryValue(tab, isContractor.value)
  if (value) query.tab = value
  else delete query.tab
  return navigateTo({ path: route.path, query }, { replace: true }) as Promise<void>
}

// Кнопка "Рассчитать стоимость" в баннере: открыть вкладку калькулятора
// (если открыта другая) и прокрутить к вкладкам — калькулятор сразу под ними.
async function openCalculator() {
  await setTab('calculator')
  await nextTick()
  document.getElementById('marketplace-sections')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

// ---- «Мастера»: client-side фильтр по виду работы (см. задание, секция 6:
// "список work_type из services", "не придумывать backend-фильтрацию") ----
const selectedContractorWorkTypeId = ref<string | null>(null)
const contractorWorkTypeOptions = computed(() => uniqueContractorWorkTypes(contractors.value))
// «Вы мастер?» на вкладке «Мастера»: гостю — регистрация и сразу
// заполнение профиля мастера (?redirect=), вошедшему без профиля — сразу
// профиль. У кого профиль уже есть (contractor !== null), блока нет; пока
// профиль не проверен (undefined) — тоже нет, чтобы не мигал.
const showBecomeMaster = computed(() => !isAuthenticated.value || contractor.value === null)
// Режим «Мастер» уже выбран, а профиля нет — не "стать мастером", а
// "заполнить профиль": без него клиенты мастера в этом списке не видят.
const becomeMasterKeys = computed(() => isAuthenticated.value && isContractor.value
  ? { title: 'marketplace.fillMasterProfileTitle', text: 'marketplace.fillMasterProfileText', cta: 'marketplace.fillMasterProfileCta' }
  : { title: 'marketplace.becomeMasterTitle', text: 'marketplace.becomeMasterText', cta: 'marketplace.becomeMasterCta' })
const becomeMasterLink = computed(() => isAuthenticated.value
  ? '/marketplace/contractor'
  : { path: '/auth/register', query: { redirect: '/marketplace/contractor' } })

// Город — общий выбор в шапке (useMarketplaceCity): сначала мастера из
// него, затем без указанного города.
const { city, restore: restoreCity } = useMarketplaceCity()
// Город из cookie — до загрузки данных, и на сервере тоже.
restoreCity()
const filteredContractors = computed(() =>
  filterContractorsByCity(filterContractorsByWorkType(contractors.value, selectedContractorWorkTypeId.value), city.value))
const showContractorFilterSheet = ref(false)

// Contractor Profile Gate: mode==='contractor' не доказывает наличие
// профиля — только реальный GET /contractor (contractor === null, не
// undefined) решает, показывать ли этот nudge.
const showContractorOnboardingBanner = computed(() => shouldShowContractorOnboarding(mode.value, contractor.value))

// На сервере — данные того, что видно сразу. В браузере те же загрузчики
// в onMounted уже ничего не перезапрашивают (у каждого своя проверка «уже
// загружено»: hero-banner-state, ключ фильтров заявок, contractorsLoaded,
// catalogLoaded).
if (import.meta.server) {
  await Promise.all([
    loadHeroBanner(),
    activeTab.value === 'requests' ? Promise.all([loadOpenRequests(), loadFilterCatalog()]) : null,
    activeTab.value === 'masters' ? fetchContractors() : null,
  ])
}

onMounted(async () => {
  void loadHeroBanner()
  void loadOpenRequests()
  void loadFilterCatalog()
  // Публичный, без auth — грузится независимо от сессии, как и открытые
  // заявки (см. задание, секция PERFORMANCE: "1 API request на список").
  void fetchContractors()
  // Эта страница — публичная (без middleware:'auth'), поэтому на жёстком
  // reload/прямом переходе ничто не гарантирует, что restore сессии (см.
  // useAuth().initialize(), вызывается из app.vue) уже завершился к этому
  // моменту (дочерние onMounted срабатывают раньше родительского) — без
  // ожидания isAuthenticated ниже мог бы быть ложно false для реально
  // залогиненного пользователя. initialize() идемпотентен, безопасно
  // вызывать здесь же (см. requests/[id].vue — тот же фикс, тот же race).
  if (!isInitialized.value) await initialize()
  // /contractor требует auth (401 для гостя) — не отправляем этот запрос
  // вообще, если сессии нет (см. задание, секция SECURITY: "не отправлять
  // auth-required requests без необходимости"). loadMyRequests() здесь
  // больше не нужен — "Мои заявки" эта страница больше не показывает (см.
  // doc comment выше); requests/[id].vue по-прежнему грузит их сам для
  // определения владельца.
  if (isAuthenticated.value) {
    void loadContractor()
  }
})
</script>

<template>
  <main class="marketplace-page">
    <!-- "Биржа" restructure v3: единственный настоящий <h1> страницы (не
         визуально-скрытый — раньше им был sr-only заголовок, потому что
         видимых заголовков у прежнего hero-carousel было несколько, теперь
         ровно один). "Мои предложения" — вторичная, но
         заметная кнопка рядом с заголовком (см. задание, секция "МОИ
         ПРЕДЛОЖЕНИЯ"): это ДРУГАЯ сущность и от "Мои заявки" (убраны с
         этой страницы, см. doc comment в script), и от самой биржи —
         поэтому не смешивается с списком заявок ниже. Видимость — та же,
         что и раньше (contractor-mode пользователи уже видят "Мои
         предложения" в AppModeNav, повторять там же ссылку не нужно). -->
    <!-- Гость/клиент: баннер первого экрана с кнопкой к калькулятору (он
         сразу под баннером). Мастер: прежний заголовок "Биржа". -->
    <MarketplaceHeroBanner v-if="!isContractor && heroBannerVisible" :show-my-offers="isAuthenticated" @calculate="openCalculator" />

    <div v-else class="marketplace-page__hero">
      <div class="marketplace-page__hero-text">
        <h1 class="text-h1 marketplace-page__title">
          {{ t('marketplace.title') }}
        </h1>
        <p class="text-secondary">
          {{ t('marketplace.pageSubtitle') }}
        </p>
      </div>
      <NuxtLink v-if="isAuthenticated && !isContractor" to="/marketplace/offers" class="btn btn-secondary marketplace-page__my-offers">
        <UiIcon name="coins" :size="16" />
        {{ t('offers.myOffers') }}
      </NuxtLink>
    </div>

    <!-- Вкладки — сразу под баннером, классические: активная вкладка
         сливается с белой панелью содержимого под ней (см. стили
         .marketplace-page__tabs / __panel). -->
    <div class="marketplace-page__tabbed">
    <nav id="marketplace-sections" class="marketplace-page__tabs" :aria-label="t('marketplace.sectionAriaLabel')">
      <button
        v-for="tab in tabs"
        :key="tab"
        type="button"
        class="marketplace-page__tab"
        :class="{ 'marketplace-page__tab--active': activeTab === tab }"
        :aria-current="activeTab === tab ? 'page' : undefined"
        @click="setTab(tab)"
      >
        <UiIcon :name="TAB_ICONS[tab]" :size="18" class="marketplace-page__tab-icon" />
        {{ t(TAB_LABEL_KEYS[tab]) }}
      </button>
    </nav>

    <div class="marketplace-page__panel">
    <!-- Калькулятор — v-show, не v-if: введённые площадь и параметры не
         сбрасываются, если заглянуть в «Мастера» и вернуться. -->
    <RenovationQuickEstimate v-if="!isContractor" v-show="activeTab === 'calculator'" />

    <template v-if="activeTab === 'requests'">
      <NuxtLink v-if="showContractorOnboardingBanner" to="/marketplace/contractor" class="marketplace-page__onboarding">
        <UiIcon name="hammer" :size="20" class="marketplace-page__onboarding-icon" />
        <span class="marketplace-page__onboarding-text">
          <span class="marketplace-page__onboarding-title">{{ t('marketplace.onboardingTitle') }}</span>
          <span class="text-caption text-muted">{{ t('marketplace.onboardingSubtitle') }}</span>
        </span>
        <UiIcon name="chevron-left" :size="16" class="marketplace-page__onboarding-arrow" />
      </NuxtLink>

      <section class="marketplace-page__section">
        <!-- "Фильтры" (категория/вид работы/количество/сортировка, см.
             MarketplaceFilters.vue). Город выбирается в шапке (AppLocationSwitch,
             общий для «Заявок» и «Мастеров») и хранится в
             requestFilters.city — "Сбросить" его не трогает. -->
        <div class="marketplace-page__filter-row">
          <MarketplaceFilters
            :categories="catalogCategories"
            :work-types="catalogWorkTypes"
            :filters="requestFilters"
            :active-count="activeFilterCount"
            @update="setRequestFilter"
            @reset="resetRequestFilters"
          />

        </div>

        <p v-if="!openRequestsLoading && !openRequestsError" class="text-caption text-muted marketplace-page__count-text">
          {{ t('marketplace.foundRequestsCount', { count: openRequestsTotal }, openRequestsTotal) }}<template v-if="city">
            · {{ locationDisplayName(city, locale) }}
          </template>
        </p>

        <div v-if="openRequestsLoading" class="marketplace-page__skeletons">
          <div v-for="n in 3" :key="n" class="marketplace-page__skeleton" />
        </div>
        <div v-else-if="openRequestsError" class="marketplace-page__state">
          <p class="text-secondary">
            {{ t('marketplace.openRequestsLoadError') }}
          </p>
          <button type="button" class="btn btn-secondary" @click="loadOpenRequests({ force: true })">
            {{ t('common.retry') }}
          </button>
        </div>
        <div v-else-if="openRequests.length === 0 && activeFilterCount === 0 && !city" class="marketplace-page__empty">
          <p class="text-secondary">
            {{ t('marketplace.openRequestsEmptyTitle') }}
          </p>
          <p class="text-caption text-muted">
            {{ t('marketplace.openRequestsEmptyText') }}
          </p>
        </div>
        <p v-else-if="openRequests.length === 0" class="text-secondary marketplace-page__empty">
          {{ t('marketplace.noRequestsMatchFilters') }}
        </p>
        <div v-else class="marketplace-page__grid">
          <MarketplaceOpenRequestCard
            v-for="request in openRequests"
            :key="request.id"
            :request="request"
            :icon="requestCardIcon(request.workTypeId, catalogWorkTypes, catalogCategories)"
          />
        </div>
        <div v-if="!openRequestsLoading && !openRequestsError && (hasMoreOpenRequests || openRequestsLoadMoreError)" class="marketplace-page__more">
          <p v-if="openRequestsLoadMoreError" class="text-caption text-muted">
            {{ t('marketplace.loadMoreError') }}
          </p>
          <button type="button" class="btn btn-secondary" :disabled="openRequestsLoadingMore" @click="loadMoreOpenRequests">
            {{ openRequestsLoadingMore ? t('common.loading') : t('marketplace.loadMore') }}
          </button>
        </div>
      </section>
    </template>

    <!-- «Мастера» — вертикальный список (см. задание, секция 4/15: "это НЕ
         carousel", "нормальный вертикальный scroll"), полностью заменил
         прежний горизонтальный showcase-carousel. Публичная — видна гостю
         без auth, тот же уже загруженный `contractors` (см. onMounted
         fetchContractors() выше) — переключение вкладки НЕ делает новый
         API-запрос. -->
    <section v-else-if="activeTab === 'masters'" class="marketplace-page__section marketplace-page__masters">
      <div class="marketplace-page__masters-head">
        <h2 class="text-h3 marketplace-page__section-title">
          {{ t('marketplace.contractorsHeading') }}
          <span v-if="!contractorsLoading && !contractorsError" class="marketplace-page__count">{{ filteredContractors.length }}</span>
        </h2>
        <p class="text-secondary marketplace-page__masters-subtitle">
          {{ city ? t('marketplace.contractorsInCity', { city: locationDisplayName(city, locale) }) : t('marketplace.contractorsSubtitle') }}
        </p>
      </div>

      <!-- Привлечение мастеров: пока их мало, это главное на вкладке. -->
      <div v-if="showBecomeMaster" class="marketplace-page__become-master">
        <span class="marketplace-page__become-master-icon" aria-hidden="true">
          <UiIcon name="hammer" :size="22" />
        </span>
        <div class="marketplace-page__become-master-text">
          <p class="marketplace-page__become-master-title">
            {{ t(becomeMasterKeys.title) }}
          </p>
          <p class="text-small text-secondary">
            {{ t(becomeMasterKeys.text) }}
          </p>
        </div>
        <NuxtLink :to="becomeMasterLink" class="btn btn-primary marketplace-page__become-master-cta">
          {{ t(becomeMasterKeys.cta) }}
        </NuxtLink>
      </div>

      <button
        v-if="!contractorsLoading && !contractorsError && contractors.length > 0"
        type="button"
        class="btn btn-secondary marketplace-page__filters-toggle"
        @click="showContractorFilterSheet = true"
      >
        <UiIcon name="sort" :size="16" />
        {{ t('marketplace.filters') }}
        <span v-if="selectedContractorWorkTypeId" class="marketplace-page__filters-badge">1</span>
      </button>

      <div v-if="contractorsLoading" class="marketplace-page__masters-list" aria-hidden="true">
        <div v-for="n in 3" :key="n" class="marketplace-page__master-skeleton" />
      </div>
      <div v-else-if="contractorsError" class="marketplace-page__state">
        <p class="text-secondary">
          {{ t('marketplace.contractorsLoadError') }}
        </p>
        <button type="button" class="btn btn-secondary" @click="retryContractors">
          {{ t('common.retry') }}
        </button>
      </div>
      <div v-else-if="contractors.length === 0" class="marketplace-page__empty">
        <p class="text-secondary">
          {{ t('marketplace.contractorsEmptyTitle') }}
        </p>
        <p class="text-caption text-muted">
          {{ t('marketplace.contractorsEmptyText') }}
        </p>
      </div>
      <p v-else-if="filteredContractors.length === 0" class="text-secondary marketplace-page__empty">
        {{ t('marketplace.noContractorsMatchFilter') }}
      </p>
      <div v-else class="marketplace-page__masters-list">
        <MarketplacePublicContractorCard
          v-for="c in filteredContractors"
          :key="c.id"
          :contractor="c"
          :own="!!contractor && contractor.id === c.id"
        />
      </div>

      <MarketplaceContractorFilterSheet
        :open="showContractorFilterSheet"
        :work-types="contractorWorkTypeOptions"
        :selected="selectedContractorWorkTypeId"
        @update:selected="selectedContractorWorkTypeId = $event"
        @close="showContractorFilterSheet = false"
      />
    </section>
    </div>
    </div>

    <!-- Промо-слайдер временно скрыт: внизу страницы его почти не видно.
         Компонент, слайды из админки и promoAudienceValue оставлены —
         чтобы вернуть, раскомментировать строку ниже (или поставить её
         между баннером и вкладками). См. PromoSlider.vue / utils/promoSlides.ts.
    <PromoSlider :audience="promoAudienceValue" />
    -->
  </main>
</template>

<style scoped>
.marketplace-page {
  max-width: 1100px;
  margin: 0 auto;
  /* space-5 top — то же значение, что и .dash в pages/projects/index.vue
     использует под общим AppHeader (см. header-consistency правку выше);
     раньше здесь стоял space-3, подобранный под тесную посадку под
     собственной (уже удалённой) шапкой страницы. */
  padding: var(--space-5) var(--space-4) var(--space-16);
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

/* Hero v3 — заголовок "Биржа" + подзаголовок слева, "Мои предложения"
   справа (см. задание: "Справа или рядом"). На mobile — колонка (кнопка
   full-width под текстом), на desktop — один ряд. */
.marketplace-page__hero {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.marketplace-page__hero-text {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.marketplace-page__title {
  margin: 0;
}

.marketplace-page__my-offers {
  align-self: flex-start;
  min-height: 44px;
}


.marketplace-page__onboarding {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-4);
  border-radius: var(--radius-card);
  background: var(--color-primary-subtle);
  text-decoration: none;
  color: inherit;
}

.marketplace-page__onboarding-icon {
  flex-shrink: 0;
  color: var(--color-primary);
}

.marketplace-page__onboarding-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.marketplace-page__onboarding-title {
  font-weight: 500;
  color: var(--color-text);
}

.marketplace-page__onboarding-arrow {
  flex-shrink: 0;
  color: var(--color-text-muted);
  transform: rotate(180deg);
}

.marketplace-page__section {
  scroll-margin-top: var(--space-4);
}

.marketplace-page__section-title {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin: 0 0 var(--space-4);
}

.marketplace-page__count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 22px;
  height: 22px;
  padding: 0 var(--space-1);
  border-radius: 999px;
  background: var(--color-surface-subtle);
  border: 1px solid var(--color-border);
  color: var(--color-text-secondary);
  font-size: var(--font-caption-size);
  font-weight: 600;
}

/* Filters row — "Фильтры" (MarketplaceFilters.vue); на mobile он сам
   сворачивается в одну кнопку-триггер (см. его собственный breakpoint). */
.marketplace-page__filter-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  margin-bottom: var(--space-3);
}

.marketplace-page__count-text {
  margin: 0 0 var(--space-3);
}

.marketplace-page__grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--space-3);
}

.marketplace-page__skeletons {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.marketplace-page__skeleton {
  height: 120px;
  border-radius: var(--radius-card);
  background: var(--color-surface-subtle);
  animation: marketplace-page-pulse 1.4s ease-in-out infinite;
}

@keyframes marketplace-page-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}

.marketplace-page__state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-6);
  text-align: center;
  border: 1px dashed var(--color-border-strong);
  border-radius: var(--radius-card);
}

.marketplace-page__empty {
  padding: var(--space-6);
  text-align: center;
  border: 1px dashed var(--color-border-strong);
  border-radius: var(--radius-card);
  background: var(--color-surface-subtle);
}

@media (min-width: 768px) {
  .marketplace-page__grid {
    grid-template-columns: repeat(2, 1fr);
  }

  .marketplace-page__hero {
    flex-direction: row;
    align-items: flex-end;
    justify-content: space-between;
    gap: var(--space-4);
  }

}

@media (min-width: 1024px) {
  .marketplace-page__grid {
    grid-template-columns: repeat(3, 1fr);
  }
}

/* ---- Вкладки «Калькулятор» / «Заявки» / «Мастера» — классические
   вкладки: равные колонки на всю ширину, подписи по центру. Неактивные —
   серые «корешки», активная — белая, с рамкой сверху и по бокам, и без
   нижней границы: сливается с белой панелью содержимого под ней. На
   телефонах (<480px) иконки прячутся — иначе три вкладки не помещаются. */
.marketplace-page__tabbed {
  display: flex;
  flex-direction: column;
}

.marketplace-page__tabs {
  /* Якорь "Найти мастера" (#marketplace-sections) — небольшой зазор сверху. */
  scroll-margin-top: var(--space-4);
  display: flex;
  gap: 4px;
}

.marketplace-page__tab {
  flex: 1 1 0;
  min-width: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  min-height: 48px;
  padding: 0 var(--space-2);
  border: 1px solid var(--color-border);
  border-bottom: none;
  border-radius: var(--radius-card-lg) var(--radius-card-lg) 0 0;
  background: var(--color-surface-subtle);
  font-family: var(--font-family);
  font-size: var(--font-body-size);
  font-weight: 600;
  white-space: nowrap;
  color: var(--color-text-secondary);
  cursor: pointer;
  transition: background var(--transition-fast), color var(--transition-fast);
}

.marketplace-page__tab:hover {
  color: var(--color-text);
}

.marketplace-page__tab:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: -2px;
}

/* Активная: белая, с оранжевой полосой сверху; заходит на 1px вниз и
   закрывает собой верхнюю границу панели — так вкладка и панель одно целое. */
.marketplace-page__tab--active {
  position: relative;
  z-index: 1;
  margin-bottom: -1px;
  padding-bottom: 1px;
  background: var(--color-surface);
  color: var(--color-graphite);
  box-shadow: inset 0 3px 0 var(--color-primary);
}

.marketplace-page__tab--active .marketplace-page__tab-icon {
  color: var(--color-primary);
}

.marketplace-page__panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  padding: var(--space-5);
  border: 1px solid var(--color-border);
  border-radius: 0 0 var(--radius-card-lg) var(--radius-card-lg);
  background: var(--color-surface);
}

/* Калькулятор — своя карточка; в панели рамка и отступы уже есть. */
.marketplace-page__panel :deep(.quick-estimate) {
  padding: 0;
  border: none;
  border-radius: 0;
}

@media (max-width: 479px) {
  .marketplace-page__tab-icon {
    display: none;
  }

  .marketplace-page__panel {
    padding: var(--space-4) var(--space-3);
  }
}

@media (min-width: 768px) {
  .marketplace-page__tab {
    min-height: 52px;
    font-size: var(--font-body-lg-size);
  }
}

/* «Вы мастер?» — заметная, но не кричащая плашка: светлый фирменный фон,
   иконка, текст и кнопка; на телефоне кнопка уходит под текст. */
.marketplace-page__become-master {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3) var(--space-4);
  margin-bottom: var(--space-4);
  padding: var(--space-4);
  border: 1px solid color-mix(in srgb, var(--color-primary) 25%, transparent);
  border-radius: var(--radius-card-lg);
  background: var(--color-primary-subtle);
}

.marketplace-page__become-master-icon {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: var(--color-surface);
  color: var(--color-primary);
}

.marketplace-page__become-master-text {
  flex: 1 1 220px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.marketplace-page__become-master-text p {
  margin: 0;
}

.marketplace-page__become-master-title {
  font-weight: 600;
  color: var(--color-text);
}

.marketplace-page__become-master-cta {
  flex-shrink: 0;
}

@media (max-width: 639px) {
  .marketplace-page__become-master-cta {
    width: 100%;
  }
}

/* ---- «Мастера» — вертикальный список (см. задание, секция 4/15: "это НЕ
   carousel", "нормальный вертикальный scroll") ---- */
.marketplace-page__masters-head {
  margin-bottom: var(--space-4);
}

.marketplace-page__masters-subtitle {
  margin: 0;
}

.marketplace-page__filters-toggle {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  min-height: 44px;
  margin-bottom: var(--space-4);
}

.marketplace-page__filters-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--color-primary);
  color: #fff;
  font-size: var(--font-caption-size);
  font-weight: 600;
}

.marketplace-page__masters-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.marketplace-page__master-skeleton {
  height: 220px;
  border-radius: var(--radius-card-lg);
  background: var(--color-surface-subtle);
  animation: marketplace-page-pulse 1.4s ease-in-out infinite;
}

@media (min-width: 768px) {
  .marketplace-page__masters-list {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
  }
}

.marketplace-page__more {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-2);
  margin-top: var(--space-4);
}
</style>
