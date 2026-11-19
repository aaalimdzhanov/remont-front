import { beforeEach, describe, expect, it, vi } from 'vitest'

const navigateToMock = vi.fn()
const useAuthMock = vi.fn()

vi.stubGlobal('defineNuxtRouteMiddleware', (fn: unknown) => fn)
vi.stubGlobal('navigateTo', (...args: unknown[]) => navigateToMock(...args))
vi.stubGlobal('useAuth', () => useAuthMock())

type MiddlewareFn = (to: unknown, from: unknown) => unknown

function auth(user: Record<string, unknown> | null, initialized = true) {
  return { isInitialized: { value: initialized }, user: { value: user }, initialize: vi.fn() }
}

beforeEach(() => {
  navigateToMock.mockReset()
  useAuthMock.mockReset()
})

describe('password-change global middleware', () => {
  it('sends a user with password_change_required to the form and back', async () => {
    useAuthMock.mockReturnValue(auth({ passwordChangeRequired: true }))
    const middleware = (await import('~/middleware/password-change.global')).default as MiddlewareFn
    await middleware({ path: '/admin', fullPath: '/admin?x=1' }, {})
    expect(navigateToMock).toHaveBeenCalledWith({ path: '/auth/change-password', query: { redirect: '/admin?x=1' } })
  })

  it('does not loop on the form itself', async () => {
    useAuthMock.mockReturnValue(auth({ passwordChangeRequired: true }))
    const middleware = (await import('~/middleware/password-change.global')).default as MiddlewareFn
    await middleware({ path: '/auth/change-password', fullPath: '/auth/change-password' }, {})
    expect(navigateToMock).not.toHaveBeenCalled()
  })

  it('lets regular users and guests through', async () => {
    const middleware = (await import('~/middleware/password-change.global')).default as MiddlewareFn
    useAuthMock.mockReturnValue(auth({ passwordChangeRequired: false }))
    await middleware({ path: '/projects', fullPath: '/projects' }, {})
    useAuthMock.mockReturnValue(auth(null))
    await middleware({ path: '/marketplace', fullPath: '/marketplace' }, {})
    expect(navigateToMock).not.toHaveBeenCalled()
  })

  it('waits for session restore before deciding', async () => {
    const state = auth(null, false)
    state.initialize.mockImplementation(async () => {
      state.user.value = { passwordChangeRequired: true }
      state.isInitialized.value = true
    })
    useAuthMock.mockReturnValue(state)
    const middleware = (await import('~/middleware/password-change.global')).default as MiddlewareFn
    await middleware({ path: '/', fullPath: '/' }, {})
    expect(state.initialize).toHaveBeenCalled()
    expect(navigateToMock).toHaveBeenCalledWith({ path: '/auth/change-password', query: { redirect: '/' } })
  })
})
