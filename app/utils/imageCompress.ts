// Сжатие фото в браузере перед загрузкой. Фото с телефона весят 5–15 МБ
// (12–48 Мп) и упирались в лимиты backend (5 МБ фото профиля, 10 МБ
// портфолио и заявки). Уменьшаем по длинной стороне и пережимаем в JPEG —
// для фото ремонта/профиля 2048 px хватает с запасом, файл выходит ~0.3–1 МБ.
//
// Заодно выкидываются EXIF-метаданные (в том числе GPS-координаты квартиры):
// canvas их не переносит. Поворот с камеры при этом сохраняется —
// браузер применяет EXIF-ориентацию при декодировании.
//
// Любая ошибка (браузер не умеет декодировать формат, нехватка памяти) —
// возвращаем исходный файл: дальше его проверит обычная валидация.

export const COMPRESS_MAX_SIDE = 2048
export const COMPRESS_QUALITY = 0.85
// Маленькие файлы не трогаем: пережатие только испортит качество.
export const COMPRESS_SKIP_BELOW_BYTES = 1024 * 1024

export interface CompressOptions {
  maxSide?: number
  quality?: number
  skipBelowBytes?: number
}

// Размер после уменьшения: длинная сторона не больше maxSide, пропорции
// сохраняются, мелкие картинки не растягиваются.
export function fitWithin(width: number, height: number, maxSide: number): { width: number, height: number } {
  const longest = Math.max(width, height)
  if (longest <= maxSide) return { width, height }
  const scale = maxSide / longest
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

export function shouldCompress(file: { type: string, size: number }, skipBelowBytes = COMPRESS_SKIP_BELOW_BYTES): boolean {
  if (!file.type.startsWith('image/')) return false
  // GIF может быть анимированным, SVG — векторный: не трогаем.
  if (file.type === 'image/gif' || file.type === 'image/svg+xml') return false
  return file.size > skipBelowBytes
}

export function jpegFileName(name: string): string {
  const base = name.replace(/\.[^./\\]+$/, '')
  return `${base || 'photo'}.jpg`
}

async function decode(file: File): Promise<{ source: CanvasImageSource, width: number, height: number, close: () => void }> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) }
  } catch (err) {
    URL.revokeObjectURL(url)
    throw err
  }
}

export async function compressImage(file: File, options: CompressOptions = {}): Promise<File> {
  const maxSide = options.maxSide ?? COMPRESS_MAX_SIDE
  const quality = options.quality ?? COMPRESS_QUALITY
  if (typeof document === 'undefined') return file
  if (!shouldCompress(file, options.skipBelowBytes)) return file

  try {
    const image = await decode(file)
    try {
      const size = fitWithin(image.width, image.height, maxSide)
      const canvas = document.createElement('canvas')
      canvas.width = size.width
      canvas.height = size.height
      const ctx = canvas.getContext('2d')
      if (!ctx) return file
      // У PNG может быть прозрачность — в JPEG она стала бы чёрной.
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, size.width, size.height)
      ctx.drawImage(image.source, 0, 0, size.width, size.height)
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', quality))
      if (!blob || blob.size >= file.size) return file
      return new File([blob], jpegFileName(file.name), { type: 'image/jpeg', lastModified: Date.now() })
    } finally {
      image.close()
    }
  } catch {
    return file
  }
}
