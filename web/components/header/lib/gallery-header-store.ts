import { createExternalStore } from '@/lib/external-store'

export interface GalleryHeaderLabel {
  date?: string
  location?: string
}

interface GalleryHeaderDetail extends GalleryHeaderLabel {
  showDate: boolean
}

export const {
  get: getGalleryHeaderDetail,
  getServer: getGalleryHeaderDetailOnServer,
  subscribe: subscribeGalleryHeaderDetail,
  set: publishGalleryHeaderDetail,
} = createExternalStore<GalleryHeaderDetail>(
  { showDate: false },
  (a, b) =>
    a.date === b.date && a.location === b.location && a.showDate === b.showDate,
)
