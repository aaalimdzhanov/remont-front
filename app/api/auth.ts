// Типизированные методы для /api/v1/auth/*. Единственный слой, который
// знает про конкретные пути этой части backend'а; useAuth() вызывает только
// эти функции, а не apiFetch напрямую.
import { apiFetch } from './client'
import type { AuthPurpose, AuthResponseDto, AuthSession, AuthUser, MeResponseDto } from './types'

function toAuthSession(dto: AuthResponseDto): AuthSession {
  return { accessToken: dto.access_token, tokenType: dto.token_type, expiresIn: dto.expires_in }
}

function toAuthUser(dto: MeResponseDto): AuthUser {
  return { id: dto.id, phone: dto.phone, role: dto.role === 'admin' ? 'admin' : 'user', passwordChangeRequired: dto.password_change_required === true, createdAt: dto.created_at, updatedAt: dto.updated_at }
}

// Ни один из этих запросов не несёт Authorization — либо токена ещё нет
// (sms/send, login, verify, reset), либо это и есть его выдача (refresh). Сам refresh
// token нигде здесь не фигурирует — он живёт только в HttpOnly cookie,
// которую браузер прикладывает сам ($fetch credentials:'include' в client.ts).
export async function sendSMS(phone: string, purpose: AuthPurpose): Promise<void> {
  await apiFetch<void>('/api/v1/auth/sms/send', { method: 'POST', auth: false, body: { phone, purpose } })
}

// password — обязателен (8–128 символов, см. utils/password.ts). Backend
// проверяет его ДО того, как "погасить" SMS-код, так что невалидный пароль
// не сжигает код — пользователь может просто ввести другой.
//
// acceptedTermsVersion — редакция соглашения и политики (content/legal.ts
// LEGAL_UPDATED), с которой пользователь согласился галочкой; backend её
// сохраняет и без неё отвечает 400 terms_not_accepted (тоже до кода).
export async function registerVerify(phone: string, code: string, password: string, acceptedTermsVersion: string): Promise<AuthSession> {
  const dto = await apiFetch<AuthResponseDto>('/api/v1/auth/register/verify', {
    method: 'POST',
    auth: false,
    body: { phone, code, password, accepted_terms_version: acceptedTermsVersion },
  })
  return toAuthSession(dto)
}

// Вход — только телефон + пароль. Неизвестный номер, неверный пароль и
// аккаунт без пароля backend намеренно не различает: всегда 401
// invalid_credentials (аккаунт без пароля задаёт его через resetPassword).
// После серии неудач — 429 login_temporarily_locked.
export async function loginWithPassword(phone: string, password: string): Promise<AuthSession> {
  const dto = await apiFetch<AuthResponseDto>('/api/v1/auth/login', {
    method: 'POST',
    auth: false,
    body: { phone, password },
  })
  return toAuthSession(dto)
}

// "Забыли пароль": код из sendSMS(phone, 'password_reset') + новый пароль.
// Backend отзывает все прежние сессии аккаунта и сразу выдаёт новую.
export async function resetPassword(phone: string, code: string, password: string): Promise<AuthSession> {
  const dto = await apiFetch<AuthResponseDto>('/api/v1/auth/password/reset', {
    method: 'POST',
    auth: false,
    body: { phone, code, password },
  })
  return toAuthSession(dto)
}

// Смена пароля вошедшим пользователем: текущий + новый. Backend отзывает
// все прежние сессии и сразу выдаёт новую (новый токен + refresh cookie),
// снимает password_change_required. Неверный текущий пароль — 400
// invalid_current_password (не 401: сессия остаётся рабочей), совпадает
// с текущим — 400 password_unchanged, серия ошибок — 429 как при входе.
export async function changePassword(currentPassword: string, newPassword: string): Promise<AuthSession> {
  const dto = await apiFetch<AuthResponseDto>('/api/v1/auth/password/change', {
    method: 'POST',
    body: { current_password: currentPassword, new_password: newPassword },
  })
  return toAuthSession(dto)
}

export async function refresh(): Promise<AuthSession> {
  const dto = await apiFetch<AuthResponseDto>('/api/v1/auth/refresh', { method: 'POST', auth: false })
  return toAuthSession(dto)
}

export async function logout(): Promise<void> {
  await apiFetch<void>('/api/v1/auth/logout', { method: 'POST', auth: false })
}

// auth: true (по умолчанию) — единственный auth-эндпоинт, которому
// действительно нужен Authorization: Bearer <accessToken>.
export async function me(): Promise<AuthUser> {
  const dto = await apiFetch<MeResponseDto>('/api/v1/auth/me')
  return toAuthUser(dto)
}
