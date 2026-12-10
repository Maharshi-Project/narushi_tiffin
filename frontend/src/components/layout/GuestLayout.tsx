import type { ReactNode } from 'react'
import { Link, Outlet } from 'react-router'

/**
 * Visitors who are not logged in: a plain top bar (name, cart, log in) and the page, no side panel. They can browse
 * menus and fill a cart; ordering asks them to log in or sign up.
 */
export function GuestLayout({
  title,
  shortTitle,
  homeTo,
  actions,
}: {
  title: string
  shortTitle: string
  homeTo: string
  actions: ReactNode
}) {
  return (
    <div className="min-h-dvh">
      <header className="border-border bg-background sticky top-0 z-20 border-b">
        <div className="mx-auto flex max-w-screen-sm items-center gap-2 px-4 py-1 md:max-w-4xl">
          <Link
            to={homeTo}
            className="text-primary font-semiwide inline-flex min-h-11 min-w-0 flex-1 items-center truncate text-lg font-bold md:text-xl"
          >
            <span className="md:hidden">{shortTitle}</span>
            <span className="hidden md:inline">{title}</span>
          </Link>
          {actions}
        </div>
      </header>
      <main className="px-4 py-6 md:px-8">
        <div className="mx-auto max-w-screen-sm">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
