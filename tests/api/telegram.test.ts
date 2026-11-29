import { beforeEach, describe, expect, it, vi } from 'vitest'

const apiFetchMock = vi.fn()
vi.mock('~/api/client', () => ({
  apiFetch: (...args: unknown[]) => apiFetchMock(...args),
}))

const { createTelegramLink, getTelegramStatus, unlinkTelegram } = await import('~/api/telegram')

beforeEach(() => {
  apiFetchMock.mockReset()
})

describe('telegram API', () => {
  it('reads the status from /me/telegram', async () => {
    apiFetchMock.mockResolvedValueOnce({ enabled: true, linked: true, username: 'ali' })
    expect(await getTelegramStatus()).toEqual({ enabled: true, linked: true, username: 'ali' })
    expect(apiFetchMock).toHaveBeenCalledWith('/api/v1/me/telegram')
  })

  it('creates a link with the message language and returns the t.me url', async () => {
    apiFetchMock.mockResolvedValueOnce({ url: 'https://t.me/usta_bot?start=abc' })
    expect(await createTelegramLink('uz')).toBe('https://t.me/usta_bot?start=abc')
    expect(apiFetchMock).toHaveBeenCalledWith('/api/v1/me/telegram/link', { method: 'POST', body: { lang: 'uz' } })
  })

  it('unlinks with DELETE', async () => {
    apiFetchMock.mockResolvedValueOnce(undefined)
    await unlinkTelegram()
    expect(apiFetchMock).toHaveBeenCalledWith('/api/v1/me/telegram', { method: 'DELETE' })
  })
})
