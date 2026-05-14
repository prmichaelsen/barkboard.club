export type ModalState = {
  isOpen: boolean
  open(): void
  close(): void
  toggle(): void
}

export interface ModalConfig {
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}
