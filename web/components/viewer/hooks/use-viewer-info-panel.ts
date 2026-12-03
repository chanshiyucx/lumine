import { useState, type RefObject } from 'react'
import type { useMobileViewerInteractions } from './use-mobile-viewer-interactions'

type MobileInfoPanel = Pick<
  ReturnType<typeof useMobileViewerInteractions>,
  | 'isInfoPanelOpen'
  | 'isInfoPanelInputDisabled'
  | 'isInfoPanelPresent'
  | 'settleInfoPanel'
>

interface UseViewerInfoPanelOptions {
  dialogRef: RefObject<HTMLElement | null>
  isMobile: boolean
  isZoomed: boolean
  mobile: MobileInfoPanel
}

/** One open state for the desktop side panel and the mobile gesture sheet. */
export function useViewerInfoPanel({
  dialogRef,
  isMobile,
  isZoomed,
  mobile,
}: UseViewerInfoPanelOptions) {
  const [isDesktopOpen, setIsDesktopOpen] = useState(true)

  const isOpen = isMobile ? mobile.isInfoPanelOpen : isDesktopOpen
  const canToggle = !isMobile || !isZoomed
  const isInputDisabled = isMobile && mobile.isInfoPanelInputDisabled
  const isMobileSheetPresent =
    isMobile && (mobile.isInfoPanelOpen || mobile.isInfoPanelPresent)

  const setOpen = (open: boolean) => {
    if (isMobile) {
      dialogRef.current?.focus({ preventScroll: true })
      mobile.settleInfoPanel(open)
    } else {
      setIsDesktopOpen(open)
    }
  }

  const toggle = () => {
    if (canToggle) {
      setOpen(!isOpen)
    }
  }

  const close = () => setOpen(false)

  return {
    isOpen,
    canToggle,
    isInputDisabled,
    isMobileSheetPresent,
    close,
    toggle,
  }
}
