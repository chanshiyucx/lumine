import { AwsClient } from 'aws4fetch'
import type { PrivateConfig } from './config'
import type { PrivateSession } from './session-token'

type StorageConfig = Pick<
  PrivateConfig,
  'accountId' | 'bucket' | 'accessKeyId' | 'secretAccessKey'
>

// Pipeline keys are raw filesystem paths. Never resolve a manifest string as a URL.
function encodeAssetPath(path: string) {
  const segments = path.split('/')
  if (
    !/^(gallery|thumbnails)\//.test(path) ||
    path.includes('\\') ||
    segments.some((segment) => !segment || segment === '.' || segment === '..')
  ) {
    throw new Error('Invalid private asset path')
  }
  return segments.map(encodeURIComponent).join('/')
}

export function privateMedia(
  { accountId, bucket, accessKeyId, secretAccessKey }: StorageConfig,
  { issuedAt, expiresAt }: PrivateSession,
) {
  const client = new AwsClient({
    accessKeyId,
    secretAccessKey,
    service: 's3',
    region: 'auto',
  })
  const base = `https://${accountId}.r2.cloudflarestorage.com/${bucket}/private/`
  // Fix both SigV4 fields to the verified session so reloads reuse identical URLs.
  const datetime = new Date(issuedAt * 1000)
    .toISOString()
    .replace(/[:-]|\.\d{3}/g, '')

  return {
    manifestRequest() {
      return client.sign(base + 'manifest.json')
    },
    async assetUrl(path: string) {
      const url = new URL(base + encodeAssetPath(path))
      url.searchParams.set('response-cache-control', 'private, no-cache')
      url.searchParams.set('X-Amz-Expires', String(expiresAt - issuedAt))
      const signed = await client.sign(url, {
        aws: { signQuery: true, datetime },
      })
      return signed.url
    },
  }
}
