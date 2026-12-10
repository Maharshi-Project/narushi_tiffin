import type { ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

/** A selectable option (pressed = chosen), used for filters and the pair pickers. */
export function ChoiceButton({
  selected,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { selected: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        'min-h-11 rounded-xl border px-3 py-2 text-left text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50',
        selected ? 'border-primary bg-primary text-surface' : 'border-border bg-surface',
        className,
      )}
      {...props}
    />
  )
}
