import { beforeEach, describe, expect, it, vi } from 'vitest'

const apiFetchMock = vi.fn()
vi.mock('~/api/client', () => ({
  apiFetch: (...args: unknown[]) => apiFetchMock(...args),
}))

const { registerVerify } = await import('~/api/auth')

beforeEach(() => {
  apiFetchMock.mockReset()
})

describe('auth api (см. remon-back auth_handler.go / auth_dto.go)', () => {
  it('registerVerify POSTs {phone, code, password} without Authorization and maps the session', async () => {
    apiFetchMock.mockResolvedValueOnce({ access_token: 'tok', token_type: 'Bearer', expires_in: 900 })

    const session = await registerVerify('+998901234567', '123456', 'secret-pass')

    expect(apiFetchMock).toHaveBeenCalledWith('/api/v1/auth/register/verify', {
      method: 'POST',
      auth: false,
      body: { phone: '+998901234567', code: '123456', password: 'secret-pass' },
    })
    expect(session).toEqual({ accessToken: 'tok', tokenType: 'Bearer', expiresIn: 900 })
  })
})
