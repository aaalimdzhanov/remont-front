import { beforeEach, describe, expect, it, vi } from 'vitest'

const apiFetchMock = vi.fn()
vi.mock('~/api/client', () => ({
  apiFetch: (...args: unknown[]) => apiFetchMock(...args),
}))

const { changePassword, loginWithPassword, me, registerVerify, resetPassword, sendSMS } = await import('~/api/auth')

beforeEach(() => {
  apiFetchMock.mockReset()
})

describe('auth api (см. remon-back auth_handler.go / auth_dto.go)', () => {
  it('registerVerify POSTs {phone, code, password, accepted_terms_version} without Authorization and maps the session', async () => {
    apiFetchMock.mockResolvedValueOnce({ access_token: 'tok', token_type: 'Bearer', expires_in: 900 })

    const session = await registerVerify('+998901234567', '123456', 'secret-pass', '2026-11-24')

    expect(apiFetchMock).toHaveBeenCalledWith('/api/v1/auth/register/verify', {
      method: 'POST',
      auth: false,
      body: { phone: '+998901234567', code: '123456', password: 'secret-pass', accepted_terms_version: '2026-11-24' },
    })
    expect(session).toEqual({ accessToken: 'tok', tokenType: 'Bearer', expiresIn: 900 })
  })

  it('loginWithPassword POSTs {phone, password} to /auth/login (no SMS code)', async () => {
    apiFetchMock.mockResolvedValueOnce({ access_token: 'tok', token_type: 'Bearer', expires_in: 900 })

    const session = await loginWithPassword('+998901234567', 'secret-pass')

    expect(apiFetchMock).toHaveBeenCalledWith('/api/v1/auth/login', {
      method: 'POST',
      auth: false,
      body: { phone: '+998901234567', password: 'secret-pass' },
    })
    expect(session.accessToken).toBe('tok')
  })

  it('resetPassword POSTs {phone, code, password} to /auth/password/reset', async () => {
    apiFetchMock.mockResolvedValueOnce({ access_token: 'tok', token_type: 'Bearer', expires_in: 900 })

    await resetPassword('+998901234567', '123456', 'new-secret')

    expect(apiFetchMock).toHaveBeenCalledWith('/api/v1/auth/password/reset', {
      method: 'POST',
      auth: false,
      body: { phone: '+998901234567', code: '123456', password: 'new-secret' },
    })
  })

  it('sendSMS passes the purpose through (password_reset)', async () => {
    apiFetchMock.mockResolvedValueOnce(undefined)
    await sendSMS('+998901234567', 'password_reset')
    expect(apiFetchMock).toHaveBeenCalledWith('/api/v1/auth/sms/send', {
      method: 'POST',
      auth: false,
      body: { phone: '+998901234567', purpose: 'password_reset' },
    })
  })

  it('changePassword POSTs {current_password, new_password} with Authorization', async () => {
    apiFetchMock.mockResolvedValueOnce({ access_token: 'tok2', token_type: 'Bearer', expires_in: 900 })
    const session = await changePassword('temp-pass-1', 'my-new-pass')
    expect(apiFetchMock).toHaveBeenCalledWith('/api/v1/auth/password/change', {
      method: 'POST',
      body: { current_password: 'temp-pass-1', new_password: 'my-new-pass' },
    })
    expect(session.accessToken).toBe('tok2')
  })

  it('me maps role and password_change_required (missing flag = false)', async () => {
    apiFetchMock.mockResolvedValueOnce({ id: 'u1', phone: '+998901234567', role: 'admin', password_change_required: true, created_at: 'c', updated_at: 'u' })
    expect(await me()).toMatchObject({ role: 'admin', passwordChangeRequired: true })
    apiFetchMock.mockResolvedValueOnce({ id: 'u1', phone: '+998901234567', created_at: 'c', updated_at: 'u' })
    expect(await me()).toMatchObject({ role: 'user', passwordChangeRequired: false })
  })
})
