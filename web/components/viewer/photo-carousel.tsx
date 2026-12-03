import { useEffect, useRef, useState } from 'react'
import type { Swiper as SwiperInstance } from 'swiper'
import { A11y, Virtual } from 'swiper/modules'
import { Swiper, SwiperSlide } from 'swiper/react'
import 'swiper/css'
import 'swiper/css/virtual'
import type { Photo } from '@/lib/photo'
import { cn } from '@/lib/style'
import { useSwiperResize } from './hooks/use-swiper-resize'
import { ProgressivePhoto } from './progressive-photo'

const SLIDE_SPEED_MS = 300
const PHOTO_SWITCH_LOAD_DELAY_MS = 150

interface PhotoCarouselProps {
  photos: readonly Photo[]
  activeIndex: number
  concealedForSharedTransition: boolean
  isMobile: boolean
  isZoomed: boolean
  isZoomEnabled: boolean
  isSwipeDisabled: boolean
  isInteractionEnabled: boolean
  onActiveIndexChange: (index: number) => void
  onZoomStateChange: (isZoomed: boolean) => void
}

export function PhotoCarousel({
  photos,
  activeIndex,
  concealedForSharedTransition,
  isMobile,
  isZoomed,
  isZoomEnabled,
  isSwipeDisabled,
  isInteractionEnabled,
  onActiveIndexChange,
  onZoomStateChange,
}: PhotoCarouselProps) {
  const swiperRef = useRef<SwiperInstance>(null)
  const [initialPhotoId] = useState(photos[activeIndex]?.id ?? null)
  const allowTouchMove = isInteractionEnabled && !isZoomed && !isSwipeDisabled

  useSwiperResize(swiperRef)

  useEffect(() => {
    const swiper = swiperRef.current
    if (swiper && swiper.activeIndex !== activeIndex) {
      swiper.slideTo(activeIndex, SLIDE_SPEED_MS)
    }
  }, [activeIndex])

  // Swiper reads the allowTouchMove prop only on init, so updates go to the instance.
  useEffect(() => {
    if (swiperRef.current) {
      swiperRef.current.allowTouchMove = allowTouchMove
    }
  }, [allowTouchMove])

  return (
    <Swiper
      modules={[A11y, Virtual]}
      className={cn(
        'absolute! inset-0 size-full',
        concealedForSharedTransition ? 'opacity-0' : 'opacity-100',
      )}
      initialSlide={activeIndex}
      slidesPerView={1}
      speed={SLIDE_SPEED_MS}
      threshold={10}
      simulateTouch={isMobile}
      allowTouchMove={allowTouchMove}
      resistanceRatio={0.65}
      preventInteractionOnTransition
      resizeObserver={false}
      updateOnWindowResize={false}
      virtual
      a11y={{
        enabled: true,
        containerMessage: 'Photo viewer',
        itemRoleDescriptionMessage: 'Photo slide',
      }}
      onSwiper={(swiper) => {
        swiperRef.current = swiper
      }}
      onSlideChange={(swiper) => {
        if (swiper.activeIndex !== activeIndex) {
          onActiveIndexChange(swiper.activeIndex)
        }
      }}
    >
      {photos.map((photo, index) => {
        const isActive = index === activeIndex

        return (
          <SwiperSlide
            key={photo.id}
            className="relative h-full overflow-hidden"
            virtualIndex={index}
            aria-label={`${index + 1} / ${photos.length}: ${photo.title}`}
          >
            <ProgressivePhoto
              key={photo.original.url}
              photo={photo}
              isActive={isActive}
              isZoomEnabled={isZoomEnabled}
              loadDelayMs={
                photo.id === initialPhotoId ? 0 : PHOTO_SWITCH_LOAD_DELAY_MS
              }
              shouldMountInteractiveImage={isInteractionEnabled}
              onZoomStateChange={isActive ? onZoomStateChange : undefined}
            />
          </SwiperSlide>
        )
      })}
    </Swiper>
  )
}
