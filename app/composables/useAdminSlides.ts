// Слайды главной в админке: список (все, включая выключенные и вне
// периода), создание с картинкой, правка полей, картинки, удаление,
// перестановка. Записи возвращают ApiError | null, как useAdminCatalog:
// форма показывает ошибку и остаётся открытой.
import {
  createAdminSlide,
  deleteAdminSlide,
  deleteAdminSlideMobileImage,
  listAdminSlides,
  setAdminSlideImage,
  setAdminSlideMobileImage,
  updateAdminSlide,
} from '~/api/adminSlides'
import { isApiError, toApiError } from '~/api/client'
import type { ApiError } from '~/api/types'
import type { AdminSlide, AdminSlideFields } from '~/api/adminTypes'
import { moveSlide, slideFieldsOf, sortSlides } from '~/utils/adminSlides'

function asApiError(err: unknown): ApiError {
  return isApiError(err) ? err : toApiError(err)
}

export function useAdminSlides() {
  const slides = useState<AdminSlide[]>('admin-slides', () => [])
  const loading = useState<boolean>('admin-slides-loading', () => false)
  const loadError = useState<ApiError | null>('admin-slides-error', () => null)

  function put(slide: AdminSlide) {
    const others = slides.value.filter(s => s.id !== slide.id)
    slides.value = sortSlides([...others, slide])
  }

  async function load(): Promise<void> {
    loading.value = true
    loadError.value = null
    try {
      slides.value = sortSlides(await listAdminSlides())
    } catch (err) {
      loadError.value = asApiError(err)
    } finally {
      loading.value = false
    }
  }

  async function write(action: () => Promise<AdminSlide | void>): Promise<ApiError | null> {
    try {
      const result = await action()
      if (result) put(result)
      return null
    } catch (err) {
      return asApiError(err)
    }
  }

  // Новый слайд: картинка обязательна; мобильная — вторым запросом. Если
  // второй не удался, слайд уже создан — ошибку возвращаем, слайд остаётся
  // в списке (мобильную можно добавить правкой).
  async function create(file: File, fields: AdminSlideFields, mobileFile: File | null): Promise<ApiError | null> {
    let created: AdminSlide
    try {
      created = await createAdminSlide(file, fields)
    } catch (err) {
      return asApiError(err)
    }
    put(created)
    if (mobileFile) return write(() => setAdminSlideMobileImage(created.id, mobileFile))
    return null
  }

  // Правка: поля, затем (если выбраны) новая основная/мобильная картинка
  // или удаление мобильной. Останавливается на первой ошибке.
  async function save(
    id: string,
    fields: AdminSlideFields,
    images: { image: File | null, mobile: File | null, removeMobile: boolean },
  ): Promise<ApiError | null> {
    const steps: (() => Promise<AdminSlide>)[] = [() => updateAdminSlide(id, fields)]
    if (images.image) steps.push(() => setAdminSlideImage(id, images.image!))
    if (images.mobile) steps.push(() => setAdminSlideMobileImage(id, images.mobile!))
    else if (images.removeMobile) steps.push(() => deleteAdminSlideMobileImage(id))
    for (const step of steps) {
      const err = await write(step)
      if (err) return err
    }
    return null
  }

  const setActive = (slide: AdminSlide, isActive: boolean) =>
    write(() => updateAdminSlide(slide.id, { ...slideFieldsOf(slide), isActive }))

  const remove = (id: string) => write(async () => {
    await deleteAdminSlide(id)
    slides.value = slides.value.filter(s => s.id !== id)
  })

  // Сдвиг на одну позицию: перенумеровывает порядок 0..n-1 и сохраняет
  // только изменившиеся слайды.
  async function move(id: string, delta: -1 | 1): Promise<ApiError | null> {
    for (const change of moveSlide(slides.value, id, delta)) {
      const slide = slides.value.find(s => s.id === change.id)!
      const err = await write(() => updateAdminSlide(slide.id, { ...slideFieldsOf(slide), sortOrder: change.sortOrder }))
      if (err) return err
    }
    return null
  }

  return { slides, loading, loadError, load, create, save, setActive, remove, move }
}
