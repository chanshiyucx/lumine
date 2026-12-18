import 'server-only'
import { cookies } from 'next/headers'
import { PRIVATE_MODE_HINT_COOKIE } from '.'
import type { PrivateConfig } from './config'
import {
  issueSessionToken,
  SESSION_SECONDS,
  verifySessionToken,
} from './session-token'

const SESSION_COOKIE = 'lumine_private_session'

function nowSeconds() {
  return Math.floor(Date.now() / 1000)
}

export async function getPrivateSession(config: PrivateConfig) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value
  return token ? verifySessionToken(config, token, nowSeconds()) : null
}

/** Starts a fixed three-day session; revisiting does not extend it. */
export async function startPrivateSession(config: PrivateConfig) {
  const cookieStore = await cookies()
  const options = {
    path: '/',
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_SECONDS,
  } as const

  cookieStore.set(SESSION_COOKIE, issueSessionToken(config, nowSeconds()), {
    ...options,
    httpOnly: true,
  })
  cookieStore.set(PRIVATE_MODE_HINT_COOKIE, '1', options)
}
