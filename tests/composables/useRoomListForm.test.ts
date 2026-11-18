import { describe, expect, it } from 'vitest'
import { useRoomListForm } from '~/composables/useRoomListForm'

const label = (type: string) => ({ bedroom: 'Спальня', living_room: 'Гостиная', kitchen: 'Кухня', bathroom: 'Ванная', hallway: 'Коридор' } as Record<string, string>)[type] ?? type

describe('useRoomListForm', () => {
  it('starts from the requested template and is valid out of the box', () => {
    const form = useRoomListForm({ template: 3 })
    expect(form.template.value).toBe(3)
    expect(form.rows.value.filter(r => r.type === 'bedroom')).toHaveLength(2)
    expect(form.isValid.value).toBe(true)
    expect(form.toBuildParams(label)).not.toBeNull()
  })

  it('defaults to the 2-room template and 2.7 m ceiling', () => {
    const form = useRoomListForm()
    expect(form.template.value).toBe(2)
    expect(form.ceilingHeight.value).toBe(2.7)
  })

  it('editing, adding or removing rows clears the highlighted template', () => {
    const form = useRoomListForm()
    form.updateRow(form.rows.value[0]!.key, { width: 5 })
    expect(form.rows.value[0]!.width).toBe(5)
    expect(form.template.value).toBeNull()

    form.applyTemplate(1)
    expect(form.template.value).toBe(1)
    form.addRow()
    expect(form.template.value).toBeNull()

    form.applyTemplate(1)
    form.removeRow(form.rows.value[1]!.key)
    expect(form.template.value).toBeNull()
  })

  it('removes the right row by key even after others were removed', () => {
    const form = useRoomListForm({ template: 2 })
    const types = form.rows.value.map(r => r.type)
    form.removeRow(form.rows.value[1]!.key)
    expect(form.rows.value.map(r => r.type)).toEqual([types[0], ...types.slice(2)])
  })

  it('invalid size or ceiling → no build params', () => {
    const form = useRoomListForm()
    form.updateRow(form.rows.value[0]!.key, { width: null })
    expect(form.isValid.value).toBe(false)
    expect(form.toBuildParams(label)).toBeNull()

    form.applyTemplate(2)
    form.ceilingHeight.value = 10
    expect(form.toBuildParams(label)).toBeNull()
  })

  it('build params carry names (numbered for repeated types) and sizes', () => {
    const form = useRoomListForm({ template: 3 })
    const params = form.toBuildParams(label)!
    expect(params.ceilingHeight).toBe(2.7)
    expect(params.rooms.map(r => r.name)).toEqual(['Гостиная', 'Спальня 1', 'Спальня 2', 'Кухня', 'Ванная', 'Коридор'])
    expect(params.rooms[0]).toMatchObject({ type: 'living_room', width: 4, length: 5 })
  })

  it('total area follows edits', () => {
    const form = useRoomListForm({ template: 1 })
    const before = form.totalArea.value
    form.addRow()
    expect(form.totalArea.value).toBe(Math.round((before + 9) * 10) / 10)
  })
})
