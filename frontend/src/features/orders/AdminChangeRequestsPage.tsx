import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { apiErrorText } from '@/lib/api-error-text'
import { formatDayLong } from '@/lib/format'
import { formatMobile } from '@/lib/mobile'
import { type AdminChangeRequest, useChangeRequests, useDecideChange } from './api'
import { OrderLines } from './OrderLines'

function RequestCard({ item }: { item: AdminChangeRequest }) {
  const { t } = useTranslation()
  const decide = useDecideChange()
  const [reason, setReason] = useState('')
  const { request, order } = item
  const o = order.order
  return (
    <Card className="space-y-3">
      <div className="space-y-1">
        <h2 className="font-semiwide text-lg font-bold">
          {o.orderNumber}, {formatDayLong(o.menuDate)}
        </h2>
        <p>
          {order.customer.fullName}{' '}
          <a
            href={`tel:${order.customer.mobile}`}
            className="text-primary inline-flex min-h-11 items-center font-medium"
          >
            {formatMobile(order.customer.mobile)}
          </a>
        </p>
      </div>
      <div>
        <p className="font-semibold">{t('admin.changeRequests.current')}</p>
        <OrderLines order={o} />
      </div>
      {request.kind === 'CANCEL' ? (
        <p className="text-danger font-semibold">{t('admin.changeRequests.cancel')}</p>
      ) : (
        <div>
          <p className="font-semibold">{t('admin.changeRequests.edit')}</p>
          <ul className="divide-border divide-y">
            {request.proposed?.tiffins.map((tf, i) => (
              <li key={i} className="py-2">
                <span className="font-semibold">
                  {tf.size === 'HALF' ? t('cart.halfLine') : t('cart.fullLine')} × {tf.quantity}
                </span>
                <span className="block">
                  {tf.pairs.map((p) => `${p.dishName} + ${p.baseName}`).join(', ')}
                </span>
              </li>
            ))}
            {request.proposed?.extras.map((e) => (
              <li key={e.menuItemId} className="py-2 font-semibold">
                {e.name} × {e.quantity}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="space-y-1">
        <label htmlFor={`decide-${request.id}`} className="block font-medium">
          {t('admin.changeRequests.reason')}
        </label>
        <textarea
          id={`decide-${request.id}`}
          value={reason}
          maxLength={500}
          onChange={(e) => setReason(e.target.value)}
          className="border-border bg-surface min-h-16 w-full rounded-xl border p-3"
        />
      </div>
      {decide.isError && (
        <Alert tone="error">{apiErrorText(decide.error) ?? t('genericError')}</Alert>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          busy={decide.isPending && decide.variables?.approve === true}
          onClick={() => decide.mutate({ id: request.id, approve: true, reason })}
        >
          {t('admin.changeRequests.approve')}
        </Button>
        <Button
          variant="danger"
          busy={decide.isPending && decide.variables?.approve === false}
          onClick={() => decide.mutate({ id: request.id, approve: false, reason })}
        >
          {t('admin.changeRequests.reject')}
        </Button>
      </div>
    </Card>
  )
}

/** Pending edit and cancel requests on confirmed orders (BUSINESS_RULES §7). */
export function AdminChangeRequestsPage() {
  const { t } = useTranslation()
  const requests = useChangeRequests()
  return (
    <section>
      <PageHeader title={t('admin.changeRequests.title')} intro={t('admin.changeRequests.intro')} />
      {requests.isPending && <p className="text-muted">{t('loading')}</p>}
      {requests.isError && <Alert tone="error">{t('genericError')}</Alert>}
      {requests.data?.length === 0 && (
        <p className="text-muted">{t('admin.changeRequests.empty')}</p>
      )}
      <div className="space-y-3">
        {requests.data?.map((item) => (
          <RequestCard key={item.request.id} item={item} />
        ))}
      </div>
    </section>
  )
}
