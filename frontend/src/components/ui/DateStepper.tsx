import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { useId, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { addDays, businessToday, formatDayWithYear } from '@/lib/format'
import { cn } from '@/lib/utils'

const box =
  'border-border bg-surface inline-flex min-h-12 items-center justify-center rounded-xl border hover:bg-background active:translate-y-px'

/**
 * A readable date with previous/next buttons and Today. Tapping the date opens the phone's own calendar (a native
 * date input lies invisibly on top), so any date is one tap away while the common ones are one press.
 */
export function DateStepper({
  label,
  value,
  onChange,
  step = 1,
  arrows = true,
  today = true,
  min,
  max,
  display = formatDayWithYear,
  previousLabel,
  nextLabel,
}: {
  label: string
  value: string
  onChange: (isoDate: string) => void
  /** Days per arrow press: 1 for a day, 7 for a week. */
  step?: number
  arrows?: boolean
  today?: boolean
  min?: string
  max?: string
  display?: (isoDate: string) => string
  previousLabel?: string
  nextLabel?: string
}) {
  const { t } = useTranslation()
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const todayIso = businessToday()
  const clamp = (d: string) => (min && d < min ? min : max && d > max ? max : d)
  const prev = addDays(value, -step)
  const next = addDays(value, step)

  return (
    <div className="space-y-1">
      <div className="flex min-h-6 items-center justify-between gap-3">
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        {today && value !== todayIso && (
          <button
            type="button"
            onClick={() => onChange(clamp(todayIso))}
            className="text-primary -my-3 inline-flex min-h-11 items-center font-medium underline"
          >
            {t('date.today')}
          </button>
        )}
      </div>
      <div className="flex items-center gap-2">
        {arrows && (
          <button
            type="button"
            aria-label={previousLabel ?? t('date.previous')}
            disabled={!!min && prev < min}
            onClick={() => onChange(clamp(prev))}
            className={cn(box, 'size-12 shrink-0 disabled:opacity-40')}
          >
            <ChevronLeft aria-hidden className="size-5" />
          </button>
        )}
        <div className={cn(box, 'relative min-w-0 flex-1 gap-2 px-3')}>
          <CalendarDays aria-hidden className="text-muted size-5 shrink-0" />
          <span aria-hidden className="truncate font-semibold tabular-nums">
            {display(value)}
          </span>
          <input
            ref={input}
            id={id}
            type="date"
            value={value}
            min={min}
            max={max}
            onClick={() => {
              try {
                input.current?.showPicker?.()
              } catch {
                // Some browsers only allow it on a direct tap; the input still opens there.
              }
            }}
            onChange={(e) => e.target.value && onChange(clamp(e.target.value))}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </div>
        {arrows && (
          <button
            type="button"
            aria-label={nextLabel ?? t('date.next')}
            disabled={!!max && next > max}
            onClick={() => onChange(clamp(next))}
            className={cn(box, 'size-12 shrink-0 disabled:opacity-40')}
          >
            <ChevronRight aria-hidden className="size-5" />
          </button>
        )}
      </div>
    </div>
  )
}
