// Баннер первого экрана в админке: загрузка, сохранение текстов (PUT —
// полная замена) и фото (отдельными запросами после текстов; останавливается
// на первой ошибке, как у слайдов). Ошибка — ApiError для формы.
import {
  deleteAdminHeroBannerImage,
  getAdminHeroBanner,
  setAdminHeroBannerImage,
  updateAdminHeroBanner,
} from '~/api/heroBanner'
import { isApiError, toApiError } from '~/api/client'
import type { ApiError } from '~/api/types'
import type { AdminHeroBanner, HeroBannerContentInput } from '~/api/adminTypes'
// Явный импорт: composable из composable (в vitest нет auto-import).
import { useHeroBanner } from '~/composables/useHeroBanner'

export interface HeroBannerImageChanges {
  image: File | null
  removeImage: boolean
  mobile: File | null
  removeMobile: boolean
}

function asApiError(err: unknown): ApiError {
  return isApiError(err) ? err : toApiError(err)
}

export function useAdminHeroBanner() {
  const banner = useState<AdminHeroBanner | null>('admin-hero-banner', () => null)
  const loading = useState<boolean>('admin-hero-banner-loading', () => false)
  const loadError = useState<ApiError | null>('admin-hero-banner-error', () => null)

  async function load(): Promise<void> {
    loading.value = true
    loadError.value = null
    try {
      banner.value = await getAdminHeroBanner()
    } catch (err) {
      loadError.value = asApiError(err)
    } finally {
      loading.value = false
    }
  }

  async function save(content: HeroBannerContentInput, images: HeroBannerImageChanges): Promise<ApiError | null> {
    const steps: (() => Promise<AdminHeroBanner>)[] = [() => updateAdminHeroBanner(content)]
    if (images.image) steps.push(() => setAdminHeroBannerImage('image', images.image!))
    else if (images.removeImage) steps.push(() => deleteAdminHeroBannerImage('image'))
    if (images.mobile) steps.push(() => setAdminHeroBannerImage('mobile-image', images.mobile!))
    else if (images.removeMobile) steps.push(() => deleteAdminHeroBannerImage('mobile-image'))
    for (const step of steps) {
      try {
        banner.value = await step()
      } catch (err) {
        return asApiError(err)
      }
    }
    // Главная в этой же вкладке покажет новое содержимое.
    void useHeroBanner().load(true)
    return null
  }

  return { banner, loading, loadError, load, save }
}
