import { createHash, createHmac, timingSafeEqual } from 'node:crypto'

export const MAX_PASSWORD_LENGTH = 1024
export const SESSION_SECONDS = 3 * 24 * 60 * 60
const SESSION_PATTERN = /^([1-9]\d{0,11})\.([\w-]{43})$/

type Credentials = { password: string; sessionSecret: string }

export interface PrivateSession {
  issuedAt: number
  expiresAt: number
}

function sha256(value: string) {
  return createHash('sha256').update(value).digest()
}

export function matchesUnlockForm(expected: string, input: unknown) {
  if (!(input instanceof FormData)) return false
  const values = input.getAll('password')
  const password = values[0]
  return (
    values.length === 1 &&
    typeof password === 'string' &&
    password.length > 0 &&
    password.length <= MAX_PASSWORD_LENGTH &&
    timingSafeEqual(sha256(password), sha256(expected))
  )
}

// Binding the password hash invalidates existing cookies on password changes.
function sign({ password, sessionSecret }: Credentials, expiresAt: number) {
  return createHmac('sha256', sessionSecret)
    .update(`${expiresAt}.${sha256(password).toString('base64url')}`)
    .digest('base64url')
}

export function issueSessionToken(credentials: Credentials, now: number) {
  const expiresAt = now + SESSION_SECONDS
  return `${expiresAt}.${sign(credentials, expiresAt)}`
}

export function verifySessionToken(
  credentials: Credentials,
  token: string,
  now: number,
): PrivateSession | null {
  const [, expiry, signature] = SESSION_PATTERN.exec(token) ?? []
  if (!expiry || !signature) return null

  const expiresAt = Number(expiry)
  const issuedAt = expiresAt - SESSION_SECONDS
  if (now < issuedAt || now >= expiresAt) return null

  const expected = Buffer.from(sign(credentials, expiresAt))
  return timingSafeEqual(Buffer.from(signature), expected)
    ? { issuedAt, expiresAt }
    : null
}
