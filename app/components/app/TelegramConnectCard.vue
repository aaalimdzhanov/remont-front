<script setup lang="ts">
import { createTelegramLink, getTelegramStatus, unlinkTelegram, type TelegramStatus } from '~/api/telegram'

// Подключение Telegram-уведомлений. Нет бота на сервере (enabled:false) или
// статус не загрузился — блок не показываем совсем: это необязательная
// функция, ошибка тут не должна мешать странице.
//
// «Подключить»: backend даёт одноразовую ссылку t.me/<бот>?start=…, человек
// нажимает Start в Telegram — привязка происходит на стороне бота. Пока
// ждём, раз в 3 с (до 3 минут) и при возврате на вкладку перечитываем
// статус.
const { t, locale } = useI18n()

const status = ref<TelegramStatus | null>(null)
const busy = ref(false)
const waiting = ref(false)
const failed = ref(false)

let pollTimer: ReturnType<typeof setInterval> | undefined
let pollUntil = 0

async function refresh(): Promise<void> {
  try {
    status.value = await getTelegramStatus()
    if (status.value.linked) stopWaiting()
  } catch {
    // Тихо: блок просто не показывается (см. выше).
  }
}

function stopWaiting(): void {
  waiting.value = false
  clearInterval(pollTimer)
  pollTimer = undefined
}

function startWaiting(): void {
  waiting.value = true
  pollUntil = Date.now() + 3 * 60_000
  clearInterval(pollTimer)
  pollTimer = setInterval(() => {
    if (Date.now() > pollUntil) stopWaiting()
    else void refresh()
  }, 3000)
}

async function connect(): Promise<void> {
  failed.value = false
  busy.value = true
  // Вкладку открываем сразу, в обработчике клика: окно, открытое после
  // await, браузеры блокируют как всплывающее.
  const win = window.open('', '_blank')
  try {
    const url = await createTelegramLink(locale.value === 'uz' ? 'uz' : 'ru')
    if (win) win.location.href = url
    else window.location.href = url
    startWaiting()
  } catch {
    win?.close()
    failed.value = true
  } finally {
    busy.value = false
  }
}

async function disconnect(): Promise<void> {
  failed.value = false
  busy.value = true
  try {
    await unlinkTelegram()
    await refresh()
  } catch {
    failed.value = true
  } finally {
    busy.value = false
  }
}

function onVisible(): void {
  if (document.visibilityState === 'visible' && waiting.value) void refresh()
}

onMounted(() => {
  void refresh()
  document.addEventListener('visibilitychange', onVisible)
})
onBeforeUnmount(() => {
  stopWaiting()
  document.removeEventListener('visibilitychange', onVisible)
})
</script>

<template>
  <section v-if="status?.enabled" class="card telegram-card">
    <div class="telegram-card__icon">
      <UiIcon name="send" :size="20" />
    </div>
    <div class="telegram-card__body">
      <h2 class="text-h3">
        {{ t('telegram.title') }}
      </h2>
      <template v-if="status.linked">
        <p class="text-secondary">
          {{ status.username ? t('telegram.linkedAs', { username: status.username }) : t('telegram.linked') }}
        </p>
        <button type="button" class="btn btn-secondary telegram-card__btn" :disabled="busy" @click="disconnect">
          {{ t('telegram.disconnect') }}
        </button>
      </template>
      <template v-else>
        <p class="text-secondary">
          {{ t('telegram.description') }}
        </p>
        <p v-if="waiting" class="text-caption text-muted">
          {{ t('telegram.waiting') }}
        </p>
        <button type="button" class="btn btn-primary telegram-card__btn" :disabled="busy" @click="connect">
          {{ t('telegram.connect') }}
        </button>
      </template>
      <p v-if="failed" class="text-caption telegram-card__error" role="alert">
        {{ t('telegram.error') }}
      </p>
    </div>
  </section>
</template>

<style scoped>
.telegram-card {
  display: flex;
  gap: var(--space-3);
  padding: var(--space-4);
}

.telegram-card__icon {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 999px;
  background: var(--color-surface-subtle);
  color: var(--color-primary);
}

.telegram-card__body {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-2);
  min-width: 0;
}

.telegram-card__btn {
  margin-top: var(--space-1);
}

.telegram-card__error {
  color: var(--color-error);
}
</style>
