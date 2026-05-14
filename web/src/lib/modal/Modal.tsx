import React from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'

// ─── Sub-components ───────────────────────────────────────────────────────────

function Header({ children }: { children: React.ReactNode }) {
  return (
    <Dialog.Title className="text-base font-display font-bold text-[color:var(--color-bark)] pr-8">
      {children}
    </Dialog.Title>
  )
}

function Body({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-sm text-[color:var(--color-mud)] leading-relaxed">
      {children}
    </div>
  )
}

function Footer({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-end gap-3 pt-2">
      {children}
    </div>
  )
}

// ─── Modal ────────────────────────────────────────────────────────────────────

interface ModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** When false, ESC and backdrop click do not close the modal. Default true. */
  dismissible?: boolean
  children: React.ReactNode
}

export function Modal({ open, onOpenChange, dismissible = true, children }: ModalProps) {
  return (
    <Dialog.Root
      open={open}
      onOpenChange={dismissible ? onOpenChange : undefined}
    >
      <Dialog.Portal>
        {/* Backdrop */}
        <Dialog.Overlay
          className="fixed inset-0 z-40"
          style={{ backgroundColor: 'color-mix(in srgb, var(--color-bark) 40%, transparent)' }}
        />
        {/* Panel */}
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2 w-full max-w-md bg-[color:var(--color-cloud)] border border-[color:var(--color-border)] rounded-2xl shadow-xl p-6 space-y-4"
          onEscapeKeyDown={dismissible ? undefined : (e) => e.preventDefault()}
          onInteractOutside={dismissible ? undefined : (e) => e.preventDefault()}
        >
          {/* Close button */}
          <Dialog.Close asChild>
            <button
              aria-label="Close modal"
              className="absolute top-4 right-4 text-[color:var(--color-mud)] hover:text-[color:var(--color-bark)] transition-colors"
            >
              <X size={16} aria-hidden />
            </button>
          </Dialog.Close>

          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

Modal.Header = Header
Modal.Body = Body
Modal.Footer = Footer
