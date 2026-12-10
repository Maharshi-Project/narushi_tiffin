import { Menu as MenuIcon, X } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, Outlet } from 'react-router'
import { cn } from '@/lib/utils'

export type PanelLink = {
  to: string
  label: string
  icon: ReactNode
  /** Only active on an exact match (for index routes). */
  end?: boolean
  badge?: ReactNode
}

/**
 * App frame with a side panel: links at the top, the account at the bottom (like a chat app). On phones the panel is
 * a drawer opened from the top bar; from tablet width up it is always visible, and the top bar's icons (the bell)
 * move to the top right of the page.
 */
export function SidePanelLayout({
  title,
  shortTitle,
  homeTo,
  links,
  footer,
  topBarExtra,
  desktopExtra = topBarExtra,
  wide = false,
}: {
  title: string
  /** Shown in the phone top bar, where icons leave less room. */
  shortTitle?: string
  homeTo: string
  links: PanelLink[]
  footer: ReactNode
  /** Icons in the phone top bar (the bell, the cart). */
  topBarExtra?: ReactNode
  /** Icons at the top right of the page on tablets and laptops, where the phone top bar is hidden. */
  desktopExtra?: ReactNode
  wide?: boolean
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const closeButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    closeButton.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const close = () => setOpen(false)

  return (
    <div className="min-h-dvh md:flex">
      <header className="border-border bg-background sticky top-0 z-20 flex items-center gap-1 border-b px-2 md:hidden">
        <button
          type="button"
          aria-label={t('nav.openMenu')}
          aria-expanded={open}
          aria-controls="side-panel"
          onClick={() => setOpen(true)}
          className="inline-flex size-11 items-center justify-center rounded-xl"
        >
          <MenuIcon aria-hidden className="size-6" />
        </button>
        <Link
          to={homeTo}
          className="text-primary font-semiwide inline-flex min-h-11 min-w-0 flex-1 items-center truncate text-lg font-bold"
        >
          {shortTitle ?? title}
        </Link>
        {topBarExtra}
      </header>

      {open && (
        <button
          type="button"
          aria-label={t('nav.closeMenu')}
          tabIndex={-1}
          onClick={close}
          className="bg-text/40 fixed inset-0 z-30 md:hidden"
        />
      )}

      <aside
        id="side-panel"
        className={cn(
          'border-border bg-surface flex-col border-r',
          'md:sticky md:top-0 md:flex md:h-dvh md:w-64 md:shrink-0',
          open
            ? 'fixed inset-y-0 left-0 z-40 flex w-72 max-w-[85vw] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] shadow-xl'
            : 'hidden',
        )}
      >
        <div className="flex items-center gap-1 px-3 py-2">
          <Link
            to={homeTo}
            onClick={close}
            className="text-primary font-semiwide inline-flex min-h-11 min-w-0 flex-1 items-center text-xl leading-tight font-bold"
          >
            {title}
          </Link>
          <button
            ref={closeButton}
            type="button"
            aria-label={t('nav.closeMenu')}
            onClick={close}
            className="inline-flex size-11 items-center justify-center rounded-xl md:hidden"
          >
            <X aria-hidden className="size-6" />
          </button>
        </div>
        <nav aria-label={t('nav.main')} className="flex-1 overflow-y-auto px-2 py-2">
          <ul className="space-y-1">
            {links.map((link) => (
              <li key={link.to}>
                <NavLink
                  to={link.to}
                  end={link.end}
                  onClick={close}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-11 items-center gap-3 rounded-xl px-3 font-semibold',
                      isActive ? 'bg-primary text-surface' : 'text-text hover:bg-background',
                    )
                  }
                >
                  <span aria-hidden className="shrink-0 [&>svg]:size-5">
                    {link.icon}
                  </span>
                  <span className="flex-1">{link.label}</span>
                  {link.badge}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="border-border border-t p-2" onClick={close}>
          {footer}
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {desktopExtra && (
          <div className="bg-background/95 sticky top-0 z-20 hidden justify-end gap-1 px-6 pt-3 backdrop-blur md:flex">
            {desktopExtra}
          </div>
        )}
        <main className="px-4 py-6 md:px-8">
          <div className={cn('mx-auto', wide ? 'max-w-4xl' : 'max-w-screen-sm')}>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}

/** The bottom-of-panel account entry: initials, name and a secondary line. */
export function AccountLink({ to, name, detail }: { to: string; name: string; detail: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        cn(
          'flex min-h-11 items-center gap-3 rounded-xl px-2 py-2',
          isActive ? 'bg-background' : 'hover:bg-background',
        )
      }
    >
      <span
        aria-hidden
        className="bg-primary text-surface inline-flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold"
      >
        {initials}
      </span>
      <span className="min-w-0">
        <span className="block truncate font-medium">{name}</span>
        <span className="text-muted block truncate text-sm">{detail}</span>
      </span>
    </NavLink>
  )
}
