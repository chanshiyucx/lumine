import { createExternalStore } from '@/lib/external-store'

// Private galleries publish their count for the shared header.
export const {
  get: getPublishedPhotoCount,
  getServer: getPublishedPhotoCountOnServer,
  subscribe: subscribePublishedPhotoCount,
  set: publishPhotoCount,
} = createExternalStore<number | null>(null)
