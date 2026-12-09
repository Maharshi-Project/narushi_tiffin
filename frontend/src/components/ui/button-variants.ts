import { cva } from 'class-variance-authority'

export const buttonVariants = cva(
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-surface hover:bg-primary-hover',
        secondary: 'border border-border bg-surface text-text hover:bg-background',
        danger: 'border border-danger bg-surface text-danger hover:bg-danger hover:text-surface',
        ghost: 'text-primary underline-offset-4 hover:underline',
      },
      width: { auto: '', full: 'w-full' },
    },
    defaultVariants: { variant: 'primary', width: 'auto' },
  },
)
