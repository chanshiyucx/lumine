import 'server-only'
import { getAlbumMapLocations } from '@/lib/album/locations'
import { fetchPhotoManifest, toPhotoCollection } from '@/lib/photo/collection'
import type { PrivateConfig } from './config'
import { privateMedia } from './r2'
import type { PrivateSession } from './session-token'

export async function getPrivatePhotoCollection(
  config: PrivateConfig,
  session: PrivateSession,
) {
  const media = privateMedia(config, session)
  const request = await media.manifestRequest()
  const [manifest, locations] = await Promise.all([
    fetchPhotoManifest(request.url, {
      headers: request.headers,
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    }),
    getAlbumMapLocations(),
  ])

  // Bound concurrent Web Crypto operations for large albums. Keep the original
  // manifest paths for photo IDs, album keys and filenames.
  const urls = new Map<string, string>()
  const batchSize = 32
  for (let i = 0; i < manifest.photos.length; i += batchSize) {
    const batch = manifest.photos.slice(i, i + batchSize)
    await Promise.all(
      batch.flatMap(({ original, thumbnail }) =>
        [original, thumbnail].map(async ({ url }) => {
          urls.set(url, await media.assetUrl(url))
        }),
      ),
    )
  }
  return toPhotoCollection(manifest, locations, (path) => {
    const url = urls.get(path)
    if (!url) throw new Error('Missing signed URL for private asset')
    return url
  })
}
