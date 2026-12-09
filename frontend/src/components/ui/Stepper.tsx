import { Minus, Plus } from 'lucide-react'

/** Quantity picker with large +/- buttons. */
export function Stepper({
  value,
  onChange,
  min = 0,
  max = 99,
  label,
  decreaseLabel,
  increaseLabel,
}: {
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  label: string
  decreaseLabel: string
  increaseLabel: string
}) {
  const button =
    'border-border bg-surface inline-flex size-11 items-center justify-center rounded-full border disabled:opacity-40'
  return (
    <div role="group" aria-label={label} className="inline-flex items-center gap-2">
      <button
        type="button"
        className={button}
        aria-label={decreaseLabel}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        <Minus aria-hidden className="size-4" />
      </button>
      <output aria-live="polite" className="min-w-6 text-center font-semibold">
        {value}
      </output>
      <button
        type="button"
        className={button}
        aria-label={increaseLabel}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Plus aria-hidden className="size-4" />
      </button>
    </div>
  )
}
