/** Where to go after logging in: the page they came from (same-site paths only), or home. */
export function safeNext(next: string | null): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/'
}
