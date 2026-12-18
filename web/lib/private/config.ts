import 'server-only'
import {
  PRIVATE_ACCESS_PASSWORD_ENV,
  PRIVATE_SESSION_SECRET_ENV,
} from '@/lib/env'

export interface PrivateConfig {
  password: string
  sessionSecret: string
  accountId: string
  bucket: string
  accessKeyId: string
  secretAccessKey: string
}

const PRIVATE_ENV = {
  password: PRIVATE_ACCESS_PASSWORD_ENV,
  sessionSecret: PRIVATE_SESSION_SECRET_ENV,
  accountId: 'R2_ACCOUNT_ID',
  bucket: 'R2_BUCKET',
  accessKeyId: 'R2_ACCESS_KEY_ID',
  secretAccessKey: 'R2_SECRET_ACCESS_KEY',
} satisfies Record<keyof PrivateConfig, string>

type PrivateEnvValues = Record<keyof PrivateConfig, string | undefined>

let hasWarned = false

/**
 * Returns null when private mode is not fully or validly configured, which
 * disables it rather than breaking every page that checks it.
 */
export function getPrivateConfig(): PrivateConfig | null {
  const values: PrivateEnvValues = {
    password: process.env[PRIVATE_ENV.password],
    sessionSecret: process.env[PRIVATE_ENV.sessionSecret],
    accountId: process.env[PRIVATE_ENV.accountId],
    bucket: process.env[PRIVATE_ENV.bucket],
    accessKeyId: process.env[PRIVATE_ENV.accessKeyId],
    secretAccessKey: process.env[PRIVATE_ENV.secretAccessKey],
  }

  if (!isComplete(values)) {
    warnIfPartiallyConfigured()
    return null
  }

  if (
    !/^[a-f0-9]{32}$/i.test(values.accountId) ||
    !/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(values.bucket)
  ) {
    warnOnce('Private mode is disabled; invalid R2_ACCOUNT_ID or R2_BUCKET.')
    return null
  }

  return values
}

function isComplete(values: PrivateEnvValues): values is PrivateConfig {
  return Object.values(values).every(Boolean)
}

// Some but not all variables set is most likely a mistake; none set means the
// mode is simply off.
function warnIfPartiallyConfigured() {
  const names = Object.values(PRIVATE_ENV)
  const missing = names.filter((name) => !process.env[name])

  if (missing.length < names.length) {
    warnOnce(`Private mode is disabled; missing ${missing.join(', ')}.`)
  }
}

function warnOnce(message: string) {
  if (hasWarned) {
    return
  }

  hasWarned = true
  console.warn(message)
}
