import { type ReactNode, useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'

/**
 * A confirmation popup: focus moves into it, Escape and the backdrop close it. Content scrolls on short screens and
 * the actions stay reachable (UI_UX §7: confirm consequential actions).
 *
 * Rendered at the end of <body>, so a popup opened from inside a form never submits that form (a <button> without a
 * type is a submit button).
 */
export function Modal({
  title,
  onClose,
  children,
  actions,
}: {
  title: string
  onClose: () => void
  children: ReactNode
  actions: ReactNode
}) {
  const titleId = useId()
  const panel = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })

  // Runs once when the popup opens. Depending on onClose (a new function every render) moved focus back to the
  // panel on each keystroke, so a reason field inside kept only its first letter.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    panel.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      previous?.focus()
    }
  }, [])

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6">
      <div aria-hidden className="bg-text/40 absolute inset-0" onClick={onClose} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="bg-surface relative flex max-h-[90dvh] w-full max-w-lg flex-col rounded-t-2xl shadow-xl sm:rounded-2xl"
      >
        <h2 id={titleId} className="font-semiwide px-5 pt-5 text-xl font-bold">
          {title}
        </h2>
        <div className="overflow-y-auto px-5 py-3">{children}</div>
        <div className="border-border flex flex-wrap justify-end gap-2 border-t px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {actions}
        </div>
      </div>
    </div>,
    document.body,
  )
}
