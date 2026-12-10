import { ArrowLeft } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useParams, useSearchParams } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { buttonVariants } from '@/components/ui/button-variants'
import { apiErrorText } from '@/lib/api-error-text'
import { formatDayLong, formatTime } from '@/lib/format'
import { usePublicMenu } from '../menu/api'
import { type Order, useCancelOrder, useOrder, useRequestChange } from './api'
import { OrderLines } from './OrderLines'
import { StatusBadge } from './StatusBadge'

function ChangeRequestNotice({ order }: { order: Order }) {
  const { t } = useTranslation()
  const request = order.changeRequest
  if (!request) return null
  const what = request.kind === 'EDIT' ? t('orders.whatEdit') : t('orders.whatCancel')
  switch (request.status) {
    case 'PENDING':
      return <Alert>{t('orders.changePending', { what })}</Alert>
    case 'LAPSED':
      // Also closed when the order is delivered or cancelled; the status already says so then.
      return order.status === 'CONFIRMED' ? <Alert>{t('orders.changeLapsed')}</Alert> : null
    case 'APPROVED':
      return <Alert tone="success">{t('orders.changeApproved')}</Alert>
    case 'REJECTED':
      return (
        <Alert tone="error">
          {t('orders.changeRejected', { note: request.note ? ` ${request.note}` : '' })}
        </Alert>
      )
  }
}

/** One order: where it stands, what is in it, and what the customer may do now (BUSINESS_RULES §7). */
export function OrderPage() {
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const [params] = useSearchParams()
  const query = useOrder(id!)
  const cancel = useCancelOrder(id!)
  const requestChange = useRequestChange(id!)
  const menu = usePublicMenu(params.get('placed') ? query.data?.menuDate : undefined)

  if (query.isPending) return <p className="text-muted">{t('loading')}</p>
  if (query.isError) return <Alert tone="error">{t('genericError')}</Alert>
  const order = query.data
  const failure = cancel.error ?? requestChange.error
  const a = order.address

  return (
    <section className="space-y-6">
      <Link
        to="/orders"
        className="text-primary inline-flex min-h-11 items-center gap-1 font-medium"
      >
        <ArrowLeft aria-hidden className="size-4" />
        {t('orders.title')}
      </Link>
      {params.get('placed') && (
        <Alert tone="success">
          <p className="font-semibold">{t('orders.placed')}</p>
          {menu.data?.confirmedByText && (
            <p>{t('orders.confirmedBy', { time: menu.data.confirmedByText })}</p>
          )}
        </Alert>
      )}
      <header className="space-y-2">
        <h1 className="page-title">{formatDayLong(order.menuDate)}</h1>
        <p className="text-muted">{t('orders.number', { number: order.orderNumber })}</p>
        <StatusBadge status={order.status} />
        <p>{t(`orders.statusHelp.${order.status}`, { time: formatTime(order.deadlineAt) })}</p>
        {order.rejectionReason && <p>{t('orders.reason', { reason: order.rejectionReason })}</p>}
        {order.status === 'CANCELLED' && order.cancelReason && (
          <p>{t('orders.reason', { reason: order.cancelReason })}</p>
        )}
        {order.billId && (
          <Link
            to={`/my-bills/${order.billId}`}
            className="text-primary inline-flex min-h-11 items-center font-medium underline"
          >
            {t('orders.seeBill')}
          </Link>
        )}
      </header>

      <ChangeRequestNotice order={order} />

      <OrderLines order={order} />

      <div className="space-y-1">
        <h2 className="font-semiwide text-xl font-bold">{t('orders.deliverTo')}</h2>
        <address className="not-italic">
          {a.label && <strong className="block">{a.label}</strong>}
          {a.houseNumber}, {a.buildingOrSociety}, {a.locality}, {a.cityArea} – {a.pincode}
        </address>
        {order.note && (
          <p className="text-muted">
            {t('orders.note')}: {order.note}
          </p>
        )}
      </div>

      {failure && <Alert tone="error">{apiErrorText(failure) ?? t('genericError')}</Alert>}
      <div className="flex flex-col gap-2">
        {order.canEdit && (
          <Link to={`/orders/${order.id}/edit`} className={buttonVariants({ width: 'full' })}>
            {t('orders.edit')}
          </Link>
        )}
        {order.canRequestChange && (
          <>
            <Link to={`/orders/${order.id}/change`} className={buttonVariants({ width: 'full' })}>
              {t('orders.requestChange')}
            </Link>
            <Button
              variant="danger"
              width="full"
              busy={requestChange.isPending}
              onClick={() =>
                window.confirm(t('orders.requestCancelConfirm', { number: order.orderNumber })) &&
                requestChange.mutate({ kind: 'CANCEL' })
              }
            >
              {t('orders.requestCancel')}
            </Button>
          </>
        )}
        {order.canCancel && (
          <Button
            variant="danger"
            width="full"
            busy={cancel.isPending}
            onClick={() =>
              window.confirm(t('orders.cancelConfirm', { number: order.orderNumber })) &&
              cancel.mutate(undefined)
            }
          >
            {t('orders.cancel')}
          </Button>
        )}
      </div>
    </section>
  )
}
