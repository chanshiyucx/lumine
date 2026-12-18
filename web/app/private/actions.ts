'use server'

import { refresh } from 'next/cache'
import { getPrivateConfig } from '@/lib/private/config'
import { startPrivateSession } from '@/lib/private/session'
import { matchesUnlockForm } from '@/lib/private/session-token'

export interface UnlockState {
  error: string | null
}

// Slows down guessing; rate limiting itself belongs to the Vercel Firewall.
const FAILED_UNLOCK_DELAY_MS = 1000

export async function unlockPrivateMode(
  _state: UnlockState,
  formData: FormData,
): Promise<UnlockState> {
  const config = getPrivateConfig()

  if (!config) {
    return { error: 'Private mode is not available.' }
  }

  if (!matchesUnlockForm(config.password, formData)) {
    await new Promise((resolve) => setTimeout(resolve, FAILED_UNLOCK_DELAY_MS))
    return { error: 'Incorrect password.' }
  }

  await startPrivateSession(config)
  refresh()

  return { error: null }
}
