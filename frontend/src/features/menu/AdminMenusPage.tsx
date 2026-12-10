import { ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { PageHeader } from '@/components/ui/PageHeader'
import { addDays, businessToday, formatDayLong, isSunday } from '@/lib/format'
import { useAdminMenus } from './api'

const DAYS = 14

/** The next two weeks of service days (no Sundays: BUSINESS_RULES §10) and each day's menu. */
export function AdminMenusPage() {
  const { t } = useTranslation()
  const today = businessToday()
  const menus = useAdminMenus(today, DAYS)
  const days = Array.from({ length: DAYS }, (_, i) => addDays(today, i)).filter((d) => !isSunday(d))

  return (
    <section>
      <PageHeader title={t('admin.menus.title')} intro={t('admin.menus.intro')} />
      {menus.isError && <Alert tone="error">{t('genericError')}</Alert>}
      <ul className="space-y-2">
        {days.map((date) => {
          const menu = menus.data?.find((m) => m.date === date)
          return (
            <li key={date}>
              <Link
                to={`/admin/menus/${date}`}
                className="border-border bg-surface hover:bg-background flex min-h-11 items-center justify-between gap-3 rounded-xl border p-3"
              >
                <div className="min-w-0 space-y-1">
                  <p className="font-semibold">{formatDayLong(date)}</p>
                  {menu && (
                    <p className="text-muted text-sm">
                      {t('admin.menus.items', { count: menu.itemCount })} ·{' '}
                      {t('admin.menus.times', {
                        deadline: menu.deadlineTime,
                        closing: menu.closingTime,
                      })}
                    </p>
                  )}
                </div>
                <span className="flex shrink-0 items-center gap-1">
                  {menus.isPending ? null : menu ? (
                    <Badge tone={menu.status === 'PUBLISHED' ? 'success' : 'neutral'}>
                      {t(`admin.menus.status.${menu.status}`)}
                    </Badge>
                  ) : (
                    <Badge tone="warning">{t('admin.menus.status.NONE')}</Badge>
                  )}
                  <ChevronRight aria-hidden className="text-muted size-5" />
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
