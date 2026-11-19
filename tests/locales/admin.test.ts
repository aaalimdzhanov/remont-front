import { describe, expect, it } from 'vitest'
import ru from '../../locales/ru.json'
import uz from '../../locales/uz.json'

function flatten(obj: Record<string, unknown>, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(obj)) {
    if (v && typeof v === 'object') Object.assign(out, flatten(v as Record<string, unknown>, `${prefix}${k}.`))
    else out[`${prefix}${k}`] = v as string
  }
  return out
}

describe('admin i18n — RU/UZ', () => {
  it('ru and uz have the same non-empty key set', () => {
    const r = flatten(ru.admin)
    const u = flatten(uz.admin)
    expect(Object.keys(u).sort()).toEqual(Object.keys(r).sort())
    for (const [key, value] of [...Object.entries(r), ...Object.entries(u)]) {
      expect(typeof value === 'string' && value.length > 0, key).toBe(true)
    }
    expect(uz.navigation.admin).toBeTruthy()
  })

  it('placeholders survive translation', () => {
    const r = flatten(ru.admin)
    const u = flatten(uz.admin)
    for (const [key, value] of Object.entries(r)) {
      const placeholders = (value.match(/\{\w+\}/g) ?? []).sort()
      expect((u[key]!.match(/\{\w+\}/g) ?? []).sort(), key).toEqual(placeholders)
    }
  })
})
