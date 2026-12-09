import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { cn } from '@/lib/utils'
import { useInbox, useMarkAllRead } from './api'

const when = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
})

/** In-app notifications (BUSINESS_RULES §12). Opening the list marks them read. */
export function NotificationsPage() {
  const { t } = useTranslation()
  const inbox = useInbox(true)
  const markAllRead = useMarkAllRead()
  const unread = inbox.data?.unread ?? 0

  useEffect(() => {
    if (unread > 0 && !markAllRead.isPending) markAllRead.mutate()
    // Only when new unread notifications arrive.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unread])

  return (
    <section className="space-y-6">
      <h1 className="page-title">{t('notifications.title')}</h1>
      {inbox.isPending && <p className="text-muted">{t('loading')}</p>}
      {inbox.isError && <Alert tone="error">{t('genericError')}</Alert>}
      {inbox.data?.items.length === 0 && <p className="text-muted">{t('notifications.empty')}</p>}
      <ul className="space-y-3">
        {inbox.data?.items.map((n) => (
          <li
            key={n.id}
            className={cn(
              'bg-surface rounded-xl border p-4',
              n.readAt ? 'border-border' : 'border-primary',
            )}
          >
            <p className="font-semibold">{n.title}</p>
            <p>{n.body}</p>
            <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
              <span className="text-muted text-sm">{when.format(new Date(n.createdAt))}</span>
              {n.link && (
                <Link
                  to={n.link}
                  className="text-primary inline-flex min-h-11 items-center font-medium"
                >
                  {t('notifications.view')}
                </Link>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
