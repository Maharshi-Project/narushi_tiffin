import type { Role } from './api'

/** Where to go after logging in: the page they came from (same-site paths only), or home. */
export function safeNext(next: string | null): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/'
}

/** Admins always land in the admin area (the dashboard unless they were heading to another admin page). */
export function landingPath(role: Role | undefined, next: string | null): string {
  const target = safeNext(next)
  if (role === 'ADMIN') return target.startsWith('/admin') ? target : '/admin'
  return target
}
