import { Modal } from './Modal'

interface ConfirmModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  body: string
  confirmLabel?: string
  confirmTone?: 'primary' | 'danger'
  onConfirm: () => void
  dismissible?: boolean
}

export function ConfirmModal({
  open,
  onOpenChange,
  title,
  body,
  confirmLabel = 'Confirm',
  confirmTone = 'primary',
  onConfirm,
  dismissible = true,
}: ConfirmModalProps) {
  const confirmClass =
    confirmTone === 'danger'
      ? 'px-5 py-2 rounded-full bg-red-500 text-white text-sm font-semibold hover:opacity-90 transition-opacity'
      : 'px-5 py-2 rounded-full bg-[color:var(--color-paw)] text-white text-sm font-semibold hover:opacity-90 transition-opacity'

  return (
    <Modal open={open} onOpenChange={onOpenChange} dismissible={dismissible}>
      <Modal.Header>{title}</Modal.Header>
      <Modal.Body>{body}</Modal.Body>
      <Modal.Footer>
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          className="px-5 py-2 rounded-full border border-[color:var(--color-bone)] text-sm font-medium text-[color:var(--color-mud)] hover:bg-[color:var(--color-cloud)] transition-colors"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => { onConfirm(); onOpenChange(false) }}
          className={confirmClass}
        >
          {confirmLabel}
        </button>
      </Modal.Footer>
    </Modal>
  )
}
