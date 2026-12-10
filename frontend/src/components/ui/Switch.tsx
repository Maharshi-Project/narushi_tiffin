import { cn } from '@/lib/utils'

/** An on/off control with a visible text state, sized for touch (UI_UX_AND_BRANDING §7, §9). */
export function Switch({
  checked,
  onChange,
  label,
  onText,
  offText,
  disabled,
}: {
  checked: boolean
  onChange: (value: boolean) => void
  label: string
  onText: string
  offText: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="inline-flex min-h-11 items-center gap-2 rounded-lg px-1 text-sm font-medium disabled:opacity-60"
    >
      <span
        aria-hidden
        className={cn(
          'relative inline-block h-6 w-11 shrink-0 rounded-full border transition-colors',
          checked ? 'border-success bg-success' : 'border-border bg-background',
        )}
      >
        <span
          className={cn(
            'bg-surface absolute top-0.5 left-0.5 size-4.5 rounded-full shadow transition-transform',
            checked ? 'translate-x-5' : 'translate-x-0',
          )}
        />
      </span>
      {/* Both texts share one grid cell, so the switch keeps the width of the longer one and nothing beside it moves. */}
      <span className="grid text-left">
        <span className={cn('col-start-1 row-start-1', !checked && 'invisible')}>{onText}</span>
        <span className={cn('col-start-1 row-start-1', checked && 'invisible')}>{offText}</span>
      </span>
    </button>
  )
}
