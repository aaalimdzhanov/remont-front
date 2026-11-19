import { beforeEach, describe, expect, it, vi } from 'vitest'

const navigateToMock = vi.fn()
const useAuthMock = vi.fn()

vi.stubGlobal('defineNuxtRouteMiddleware', (fn: unknown) => fn)
vi.stubGlobal('navigateTo', (...args: unknown[]) => navigateToMock(...args))
vi.stubGlobal('useAuth', () => useAuthMock())

type MiddlewareFn = (to: unknown, from: unknown) => unknown

function auth(isAuthenticated: boolean, isAdmin: boolean) {
  return { isInitialized: { value: true }, isAuthenticated: { value: isAuthenticated }, isAdmin: { value: isAdmin }, initialize: vi.fn() }
}

beforeEach(() => {
  navigateToMock.mockReset()
  useAuthMock.mockReset()
  navigateToMock.mockImplementation((to: unknown) => ({ redirect: to }))
})

describe('admin middleware', () => {
  it('admin passes', async () => {
    useAuthMock.mockReturnValue(auth(true, true))
    const middleware = (await import('~/middleware/admin')).default as MiddlewareFn
    expect(await middleware({ fullPath: '/admin' }, {})).toBeUndefined()
    expect(navigateToMock).not.toHaveBeenCalled()
  })

  it('guest goes to login and comes back', async () => {
    useAuthMock.mockReturnValue(auth(false, false))
    const middleware = (await import('~/middleware/admin')).default as MiddlewareFn
    await middleware({ fullPath: '/admin/materials' }, {})
    expect(navigateToMock).toHaveBeenCalledWith({ path: '/auth/login', query: { redirect: '/admin/materials' } })
  })

  it('a regular user is sent home', async () => {
    useAuthMock.mockReturnValue(auth(true, false))
    const middleware = (await import('~/middleware/admin')).default as MiddlewareFn
    await middleware({ fullPath: '/admin' }, {})
    expect(navigateToMock).toHaveBeenCalledWith('/')
  })
})
