import { type ReactNode, useEffect, useId, useRef } from 'react'

/**
 * A confirmation popup: focus moves into it, Escape and the backdrop close it. Content scrolls on short screens and
 * the actions stay reachable (UI_UX §7: confirm consequential actions).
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

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    panel.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      previous?.focus()
    }
  }, [onClose])

  return (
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
    </div>
  )
}
