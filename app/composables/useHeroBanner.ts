// Баннер первого экрана для главной: GET /api/v1/hero-banner один раз за
// сессию (useState). state:
//  - 'loading' / 'error' — показываем встроенное содержимое (DEFAULT_HERO_BANNER);
//  - 'ready' + banner — то, что задал админ;
//  - 'ready' + null — админ выключил баннер.
import { getHeroBanner } from '~/api/heroBanner'
import type { HeroBanner } from '~/api/adminTypes'

export function useHeroBanner() {
  const banner = useState<HeroBanner | null>('hero-banner', () => null)
  const state = useState<'idle' | 'loading' | 'ready' | 'error'>('hero-banner-state', () => 'idle')

  async function load(force = false): Promise<void> {
    if (!force && (state.value === 'loading' || state.value === 'ready')) return
    state.value = 'loading'
    try {
      banner.value = await getHeroBanner()
      state.value = 'ready'
    } catch {
      state.value = 'error'
    }
  }

  // false — только если админ явно выключил баннер.
  const visible = computed(() => !(state.value === 'ready' && banner.value === null))

  return { banner, state, visible, load }
}
