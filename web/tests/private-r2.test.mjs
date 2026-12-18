import assert from 'node:assert/strict'
import test from 'node:test'
import { privateMedia } from '../lib/private/r2.ts'
import {
  issueSessionToken,
  verifySessionToken,
} from '../lib/private/session-token.ts'

const config = {
  bucket: 'gallery',
  accountId: 'a'.repeat(32),
  accessKeyId: 'example',
  secretAccessKey: 'fake',
}
const credentials = { password: 'test', sessionSecret: 'a'.repeat(32) }
const token = issueSessionToken(credentials, 1735689600)
const session = verifySessionToken(credentials, token, 1735948799)
assert.ok(session)
const media = privateMedia(config, session)

test('manifest uses server-side GET authorization without a shareable query', async () => {
  const request = await media.manifestRequest()
  assert.equal(request.method, 'GET')
  assert.equal(
    request.url,
    `https://${config.accountId}.r2.cloudflarestorage.com/gallery/private/manifest.json`,
  )
  assert.match(
    request.headers.get('authorization'),
    /^AWS4-HMAC-SHA256 Credential=example\//,
  )
})

test('asset signature binds the raw object key and fixed three-day session', async () => {
  const key = 'gallery/旅行/a +#?%.avif'
  const url = new URL(await media.assetUrl(key))
  assert.equal(url.href, await privateMedia(config, session).assetUrl(key))
  assert.equal(decodeURIComponent(url.pathname), '/gallery/private/' + key)
  assert.equal(url.hash, '')
  assert.equal(url.searchParams.get('X-Amz-Date'), '20250101T000000Z')
  assert.equal(
    Number(url.searchParams.get('X-Amz-Expires')),
    session.expiresAt - session.issuedAt,
  )
  const signature = url.searchParams.get('X-Amz-Signature')
  assert.match(signature, /^[a-f0-9]{64}$/)
  assert.ok(!url.href.includes(config.secretAccessKey))
  const thumbnail = new URL(
    await media.assetUrl(key.replace('gallery/', 'thumbnails/')),
  )
  assert.notEqual(thumbnail.searchParams.get('X-Amz-Signature'), signature)
})

test('originals and thumbnails require private cache revalidation', async () => {
  for (const dir of ['gallery', 'thumbnails']) {
    const url = new URL(await media.assetUrl(`${dir}/photo.avif`))
    assert.equal(
      url.searchParams.get('response-cache-control'),
      'private, no-cache',
    )
  }
})

test('only raw paths within the two asset directories are signed', async () => {
  for (const key of [
    'manifest.json',
    'public/a',
    '/gallery/a',
    'gallery/',
    'gallery/../manifest.json',
    'gallery//x',
    'gallery/./x',
    'thumbnails/..\\x',
    'https://example.org/a',
  ]) {
    await assert.rejects(media.assetUrl(key), /Invalid private asset path/)
  }
  const literal = new URL(await media.assetUrl('gallery/%2e%2e/a'))
  assert.equal(literal.pathname, '/gallery/private/gallery/%252e%252e/a')
})
