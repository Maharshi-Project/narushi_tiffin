import { ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/utils'
import { type Notification, useInbox, useMarkAllRead, useMarkRead } from './api'

const when = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
})

function Item({ n, onOpen }: { n: Notification; onOpen: (n: Notification) => void }) {
  const { t } = useTranslation()
  const unread = n.readAt === null
  const body = (
    <>
      <span className="min-w-0 flex-1 space-y-1">
        <span className="flex items-center gap-2">
          {unread && <span aria-hidden className="bg-primary size-2.5 shrink-0 rounded-full" />}
          <span className={cn('leading-tight', unread ? 'font-bold' : 'font-medium')}>
            {n.title}
          </span>
          {unread && <span className="sr-only">({t('notifications.new')})</span>}
        </span>
        <span className={cn('block', !unread && 'text-muted')}>{n.body}</span>
        <span className="text-muted block text-sm">{when.format(new Date(n.createdAt))}</span>
      </span>
      {n.link && <ChevronRight aria-hidden className="text-muted mt-0.5 size-5 shrink-0" />}
    </>
  )
  const className = cn(
    'flex w-full items-start gap-3 rounded-xl border p-4 text-left',
    unread ? 'border-primary bg-primary/5' : 'border-border bg-surface',
  )
  return n.link || unread ? (
    <button
      type="button"
      onClick={() => onOpen(n)}
      className={cn(className, 'hover:border-primary')}
    >
      {body}
    </button>
  ) : (
    <div className={className}>{body}</div>
  )
}

/**
 * In-app notifications for customers and admins (BUSINESS_RULES §12). Unread ones are highlighted; tapping one marks
 * it read and opens what it is about.
 */
export function NotificationsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const inbox = useInbox(true)
  const markRead = useMarkRead()
  const markAllRead = useMarkAllRead()
  const unread = inbox.data?.unread ?? 0

  const open = (n: Notification) => {
    if (n.readAt === null) markRead.mutate(n.id)
    if (n.link) navigate(n.link)
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="page-title">{t('notifications.title')}</h1>
          {unread > 0 && (
            <p className="text-muted">{t('notifications.unread', { count: unread })}</p>
          )}
        </div>
        {unread > 0 && (
          <Button
            variant="secondary"
            busy={markAllRead.isPending}
            onClick={() => markAllRead.mutate()}
          >
            {t('notifications.markAll')}
          </Button>
        )}
      </div>
      {inbox.isPending && <p className="text-muted">{t('loading')}</p>}
      {inbox.isError && <Alert tone="error">{t('genericError')}</Alert>}
      {inbox.data?.items.length === 0 && <p className="text-muted">{t('notifications.empty')}</p>}
      <ul className="space-y-3">
        {inbox.data?.items.map((n) => (
          <li key={n.id}>
            <Item n={n} onOpen={open} />
          </li>
        ))}
      </ul>
    </section>
  )
}
