import { forwardRef, useId, type SelectHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

type Props = SelectHTMLAttributes<HTMLSelectElement> & { label: string }

export const SelectField = forwardRef<HTMLSelectElement, Props>(function SelectField(
  { label, className, id, children, ...props },
  ref,
) {
  const generatedId = useId()
  const selectId = id ?? generatedId
  return (
    <div className="space-y-1">
      <label htmlFor={selectId} className="block font-medium">
        {label}
      </label>
      <select
        ref={ref}
        id={selectId}
        className={cn(
          'border-border bg-surface min-h-11 w-full rounded-xl border px-3 text-base',
          className,
        )}
        {...props}
      >
        {children}
      </select>
    </div>
  )
})
