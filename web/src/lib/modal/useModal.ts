import { useState, useCallback } from 'react'
import type { ModalConfig, ModalState } from './types'

export function useModal(config: ModalConfig = {}): ModalState {
  const [isOpen, setIsOpen] = useState(config.defaultOpen ?? false)

  const open = useCallback(() => {
    setIsOpen(true)
    config.onOpenChange?.(true)
  }, [config.onOpenChange])

  const close = useCallback(() => {
    setIsOpen(false)
    config.onOpenChange?.(false)
  }, [config.onOpenChange])

  const toggle = useCallback(() => {
    setIsOpen(prev => {
      const next = !prev
      config.onOpenChange?.(next)
      return next
    })
  }, [config.onOpenChange])

  return { isOpen, open, close, toggle }
}
