import Image from 'next/image'
import { getThumbHashDataUrl } from '@/lib/thumbhash'

type ThumbHashImageProps = { className?: string } & (
  | { thumbHash: string; placeholderSrc?: never }
  | { thumbHash?: never; placeholderSrc: string }
)

export function ThumbHashImage({ className, ...source }: ThumbHashImageProps) {
  const src =
    source.placeholderSrc === undefined
      ? getThumbHashDataUrl(source.thumbHash)
      : source.placeholderSrc

  return (
    <Image
      src={src}
      alt=""
      aria-hidden="true"
      className={className}
      decoding="async"
      fill
    />
  )
}
