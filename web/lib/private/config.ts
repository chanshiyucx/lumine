import 'server-only'
import { z } from 'zod'
import { MAX_PASSWORD_LENGTH } from './session-token'

const privateEnv = z.object({
  PRIVATE_ACCESS_PASSWORD: z.string().min(1).max(MAX_PASSWORD_LENGTH),
  PRIVATE_SESSION_SECRET: z.string().min(32),
  R2_ACCOUNT_ID: z.string().regex(/^[a-f0-9]{32}$/i),
  R2_BUCKET: z.string().regex(/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/),
  R2_ACCESS_KEY_ID: z.string().min(1),
  R2_SECRET_ACCESS_KEY: z.string().min(1),
})

const privateConfig = privateEnv.transform((env) => ({
  password: env.PRIVATE_ACCESS_PASSWORD,
  sessionSecret: env.PRIVATE_SESSION_SECRET,
  accountId: env.R2_ACCOUNT_ID,
  bucket: env.R2_BUCKET,
  accessKeyId: env.R2_ACCESS_KEY_ID,
  secretAccessKey: env.R2_SECRET_ACCESS_KEY,
}))

export type PrivateConfig = z.infer<typeof privateConfig>

let hasWarned = false

/** Fail closed without disabling the public gallery. Never log secret values. */
export function getPrivateConfig(): PrivateConfig | null {
  const result = privateConfig.safeParse(process.env)
  if (result.success) return result.data

  if (
    !hasWarned &&
    Object.keys(privateEnv.shape).some((key) => process.env[key])
  ) {
    hasWarned = true
    const names = result.error.issues.map((issue) => issue.path[0])
    console.warn(
      `Private mode is disabled; missing or invalid: ${names.join(', ')}.`,
    )
  }
  return null
}
