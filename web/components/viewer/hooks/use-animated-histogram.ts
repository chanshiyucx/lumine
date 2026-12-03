import { useEffect, useRef, type RefObject } from 'react'
import {
  calculateSpringProgress,
  copyHistogram,
  createHistogramRenderer,
  interpolateHistogram,
} from '../lib/histogram-renderer'
import { createHistogramBins, type HistogramBins } from '../lib/photo-histogram'

const HISTOGRAM_ANIMATION_DURATION_MS = 750
const HISTOGRAM_ANIMATION_REST_DELTA = 0.001

export interface CanvasSize {
  height: number
  width: number
}

/**
 * Draws `histogram` on the canvas. A new histogram springs from whatever is on screen,
 * so switching photos mid-animation continues from the current frame.
 */
export function useAnimatedHistogram(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  histogram: HistogramBins | null,
  dimensions: CanvasSize,
  isActive: boolean,
) {
  const previousHistogramRef = useRef<HistogramBins>(null)
  const currentVisualHistogramRef = useRef<HistogramBins>(null)
  const animationStartHistogramRef = useRef<HistogramBins>(null)
  const interpolationBufferRef = useRef<HistogramBins>(null)

  useEffect(() => {
    if (!isActive) {
      previousHistogramRef.current = histogram
      currentVisualHistogramRef.current = histogram
      return
    }

    const canvas = canvasRef.current
    if (
      !canvas ||
      !histogram ||
      dimensions.width <= 0 ||
      dimensions.height <= 0
    ) {
      return
    }

    const renderHistogram = createHistogramRenderer(canvas, dimensions)
    if (!renderHistogram) {
      return
    }

    const currentStartHistogram =
      currentVisualHistogramRef.current ?? previousHistogramRef.current

    if (!currentStartHistogram || previousHistogramRef.current === histogram) {
      renderHistogram(histogram)
      previousHistogramRef.current = histogram
      currentVisualHistogramRef.current = histogram
      return
    }

    const animationStartHistogram = copyHistogram(
      currentStartHistogram,
      animationStartHistogramRef.current ?? createHistogramBins(),
    )
    animationStartHistogramRef.current = animationStartHistogram
    const interpolationBuffer =
      interpolationBufferRef.current ?? createHistogramBins()
    interpolationBufferRef.current = interpolationBuffer
    const startAt = performance.now()

    const animate = (now: number) => {
      const elapsedMs = now - startAt
      const progress = calculateSpringProgress(elapsedMs / 1000)

      const interpolated = interpolateHistogram(
        animationStartHistogram,
        histogram,
        progress,
        interpolationBuffer,
      )

      currentVisualHistogramRef.current = interpolated
      renderHistogram(interpolated)

      const isCompleted =
        Math.abs(1 - progress) < HISTOGRAM_ANIMATION_REST_DELTA ||
        elapsedMs >= HISTOGRAM_ANIMATION_DURATION_MS

      if (!isCompleted) {
        frame = window.requestAnimationFrame(animate)
      } else {
        renderHistogram(histogram)
        previousHistogramRef.current = histogram
        currentVisualHistogramRef.current = histogram
      }
    }

    let frame = window.requestAnimationFrame(animate)

    return () => window.cancelAnimationFrame(frame)
  }, [canvasRef, dimensions, histogram, isActive])
}
