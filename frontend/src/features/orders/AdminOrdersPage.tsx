import { MessageCircle, Phone } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ChoiceButton } from '@/components/ui/ChoiceButton'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { SelectField } from '@/components/ui/SelectField'
import { TextField } from '@/components/ui/TextField'
import { ApiError } from '@/lib/api-client'
import { apiErrorText } from '@/lib/api-error-text'
import { businessToday, formatDayLong } from '@/lib/format'
import { formatMobile } from '@/lib/mobile'
import { whatsappLink } from '../admin/whatsapp'
import { KitchenCounts } from '../kitchen/KitchenCounts'
import {
  type AdminOrder,
  fetchConfirmAllPreview,
  type KitchenSummary,
  type OrderStatus,
  useAdminCancelOrder,
  useAdminOrders,
  useConfirmAll,
  useConfirmOrder,
  useDeliverMany,
  useDeliverOrder,
  useRejectOrder,
} from './api'
import { OrderLines } from './OrderLines'
import { StatusBadge } from './StatusBadge'

const filters = {
  WAITING: ['PLACED', 'LATE_PLACED'],
  CONFIRMED: ['CONFIRMED'],
  DELIVERED: ['DELIVERED'],
  CLOSED: ['REJECTED', 'CANCELLED', 'EXPIRED'],
  ALL: [],
} as const satisfies Record<string, readonly OrderStatus[]>
type Filter = keyof typeof filters

const money = /^\d{1,5}(\.\d{1,2})?$/

function ConfirmPanel({ order, onDone }: { order: AdminOrder; onDone: () => void }) {
  const { t } = useTranslation()
  const confirm = useConfirmOrder()
  const [prices, setPrices] = useState(() =>
    Object.fromEntries(
      order.order.tiffins.map((tf) => [tf.id, { price: String(tf.unitPrice), note: '' }]),
    ),
  )
  const invalid = Object.values(prices).some((p) => !money.test(p.price.trim()))
  const submit = () =>
    confirm.mutate(
      {
        id: order.order.id,
        prices: order.order.tiffins.map((tf) => ({
          tiffinId: tf.id,
          unitPrice: Number(prices[tf.id]!.price),
          note: prices[tf.id]!.note.trim() || null,
        })),
      },
      { onSuccess: onDone },
    )
  return (
    <div className="border-border space-y-3 rounded-xl border p-3">
      {order.order.tiffins.map((tf) => {
        const line = `${tf.size === 'HALF' ? t('cart.halfLine') : t('cart.fullLine')} × ${tf.quantity}`
        const value = prices[tf.id]!
        return (
          <div key={tf.id} className="grid gap-2 sm:grid-cols-2">
            <TextField
              label={t('admin.orders.priceFor', { line })}
              inputMode="decimal"
              value={value.price}
              error={money.test(value.price.trim()) ? undefined : t('validation.price')}
              onChange={(e) =>
                setPrices((p) => ({ ...p, [tf.id]: { ...value, price: e.target.value } }))
              }
            />
            <TextField
              label={t('admin.orders.priceNote')}
              value={value.note}
              maxLength={200}
              onChange={(e) =>
                setPrices((p) => ({ ...p, [tf.id]: { ...value, note: e.target.value } }))
              }
            />
          </div>
        )
      })}
      {confirm.isError && (
        <Alert tone="error">{apiErrorText(confirm.error) ?? t('genericError')}</Alert>
      )}
      <div className="flex flex-wrap gap-2">
        <Button busy={confirm.isPending} disabled={invalid} onClick={submit}>
          {t('admin.orders.confirmWithPrices')}
        </Button>
        <Button variant="secondary" onClick={onDone}>
          {t('admin.orders.cancel')}
        </Button>
      </div>
    </div>
  )
}

function RejectPanel({ order, onDone }: { order: AdminOrder; onDone: () => void }) {
  const { t } = useTranslation()
  const reject = useRejectOrder()
  const [reason, setReason] = useState('')
  const message = t('admin.orders.whatsappReject', {
    number: order.order.orderNumber,
    date: formatDayLong(order.order.menuDate),
    reason: reason.trim() ? ` ${reason.trim()}` : '',
  })
  return (
    <div className="border-border space-y-3 rounded-xl border p-3">
      <label htmlFor={`reject-${order.order.id}`} className="block font-medium">
        {t('admin.orders.reason')}
      </label>
      <textarea
        id={`reject-${order.order.id}`}
        value={reason}
        maxLength={500}
        onChange={(e) => setReason(e.target.value)}
        className="border-border bg-surface min-h-20 w-full rounded-xl border p-3"
      />
      {reject.isError && (
        <Alert tone="error">{apiErrorText(reject.error) ?? t('genericError')}</Alert>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="danger"
          busy={reject.isPending}
          onClick={() => reject.mutate({ id: order.order.id, reason }, { onSuccess: onDone })}
        >
          {t('admin.orders.rejectConfirm')}
        </Button>
        <Button variant="secondary" onClick={onDone}>
          {t('admin.orders.cancel')}
        </Button>
        <a
          href={whatsappLink(order.customer.mobile, message)}
          target="_blank"
          rel="noreferrer"
          className="text-primary inline-flex min-h-11 items-center gap-1 font-medium"
        >
          <MessageCircle aria-hidden className="size-4" />
          {t('admin.whatsapp')}
        </a>
      </div>
    </div>
  )
}

function CancelPanel({ order, onDone }: { order: AdminOrder; onDone: () => void }) {
  const { t } = useTranslation()
  const cancel = useAdminCancelOrder()
  const [reason, setReason] = useState('')
  const message = t('admin.orders.whatsappCancel', {
    number: order.order.orderNumber,
    date: formatDayLong(order.order.menuDate),
    reason: reason.trim(),
  })
  return (
    <div className="border-border space-y-3 rounded-xl border p-3">
      {order.order.billId && <p className="text-sm">{t('admin.orders.cancelBilled')}</p>}
      <label htmlFor={`cancel-${order.order.id}`} className="block font-medium">
        {t('admin.orders.cancelReason')}
      </label>
      <textarea
        id={`cancel-${order.order.id}`}
        value={reason}
        maxLength={500}
        required
        onChange={(e) => setReason(e.target.value)}
        className="border-border bg-surface min-h-20 w-full rounded-xl border p-3"
      />
      {cancel.isError && (
        <Alert tone="error">{apiErrorText(cancel.error) ?? t('genericError')}</Alert>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="danger"
          disabled={!reason.trim()}
          busy={cancel.isPending}
          onClick={() =>
            cancel.mutate({ id: order.order.id, reason: reason.trim() }, { onSuccess: onDone })
          }
        >
          {t('admin.orders.cancelDo')}
        </Button>
        <Button variant="secondary" onClick={onDone}>
          {t('admin.orders.keep')}
        </Button>
        {reason.trim() && (
          <a
            href={whatsappLink(order.customer.mobile, message)}
            target="_blank"
            rel="noreferrer"
            className="text-primary inline-flex min-h-11 items-center gap-1 font-medium"
          >
            <MessageCircle aria-hidden className="size-4" />
            {t('admin.whatsapp')}
          </a>
        )}
      </div>
    </div>
  )
}

function OrderCard({ order }: { order: AdminOrder }) {
  const { t } = useTranslation()
  const [mode, setMode] = useState<'confirm' | 'reject' | 'cancel' | null>(null)
  const deliver = useDeliverOrder()
  const o = order.order
  const a = o.address
  const unconfirmed = o.status === 'PLACED' || o.status === 'LATE_PLACED'
  const cancellable = unconfirmed || o.status === 'CONFIRMED' || o.status === 'DELIVERED'
  const deliverable = o.status === 'CONFIRMED' && o.menuDate <= businessToday()
  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semiwide text-lg font-bold">{o.orderNumber}</h2>
        <StatusBadge status={o.status} admin />
      </div>
      <div className="space-y-1">
        <p className="font-semibold">
          {order.customer.fullName}{' '}
          <span className="text-muted font-normal">{order.customer.customerCode}</span>
        </p>
        <div className="flex flex-wrap gap-x-4">
          <a
            href={`tel:${order.customer.mobile}`}
            className="text-primary inline-flex min-h-11 items-center gap-1 font-medium"
          >
            <Phone aria-hidden className="size-4" />
            {formatMobile(order.customer.mobile)}
          </a>
          <a
            href={whatsappLink(order.customer.mobile)}
            target="_blank"
            rel="noreferrer"
            className="text-primary inline-flex min-h-11 items-center gap-1 font-medium"
          >
            <MessageCircle aria-hidden className="size-4" />
            {t('admin.whatsapp')}
          </a>
        </div>
        <address className="not-italic">
          {a.label && <strong>{a.label}: </strong>}
          {a.houseNumber}, {a.buildingOrSociety}, {a.locality}, {a.cityArea}
        </address>
        <Badge>
          {a.pincode} {o.deliveryAreaName}
        </Badge>
      </div>
      <OrderLines order={o} />
      {o.note && <p className="text-muted">{t('admin.orders.note', { note: o.note })}</p>}
      {o.changeRequest?.status === 'PENDING' && (
        <Link
          to="/admin/change-requests"
          className="text-primary inline-flex min-h-11 items-center font-medium underline"
        >
          {t('nav.changeRequests')}
        </Link>
      )}
      {o.status === 'CANCELLED' && o.cancelReason && (
        <p className="text-muted">{t('orders.reason', { reason: o.cancelReason })}</p>
      )}
      {o.billId && (
        <Link
          to={`/admin/billing/${o.billId}`}
          className="text-primary inline-flex min-h-11 items-center font-medium underline"
        >
          {t('admin.orders.seeBill')}
        </Link>
      )}
      {mode === null && (unconfirmed || cancellable) && (
        <div className="flex flex-wrap gap-2">
          {unconfirmed && (
            <>
              <Button onClick={() => setMode('confirm')}>{t('admin.orders.confirm')}</Button>
              <Button variant="danger" onClick={() => setMode('reject')}>
                {t('admin.orders.reject')}
              </Button>
            </>
          )}
          {deliverable && (
            <Button busy={deliver.isPending} onClick={() => deliver.mutate(o.id)}>
              {t('admin.orders.markDelivered')}
            </Button>
          )}
          {cancellable && (
            <Button variant="secondary" onClick={() => setMode('cancel')}>
              {t('admin.orders.cancelOrder')}
            </Button>
          )}
        </div>
      )}
      {deliver.isError && (
        <Alert tone="error">{apiErrorText(deliver.error) ?? t('genericError')}</Alert>
      )}
      {mode === 'confirm' && <ConfirmPanel order={order} onDone={() => setMode(null)} />}
      {mode === 'reject' && <RejectPanel order={order} onDone={() => setMode(null)} />}
      {mode === 'cancel' && <CancelPanel order={order} onDone={() => setMode(null)} />}
    </Card>
  )
}

function ConfirmAll({ date }: { date: string }) {
  const { t } = useTranslation()
  const confirmAll = useConfirmAll(date)
  const [preview, setPreview] = useState<{ orderIds: string[]; summary: KitchenSummary } | null>(
    null,
  )
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const open = async () => {
    setLoading(true)
    setError(null)
    try {
      setPreview(await fetchConfirmAllPreview(date))
    } catch (e) {
      setError(apiErrorText(e) ?? t('genericError'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <Button busy={loading} onClick={() => void open()}>
        {t('admin.orders.confirmAll')}
      </Button>
      {error && <Alert tone="error">{error}</Alert>}
      {confirmAll.data && (
        <Alert tone="success">
          {t('admin.orders.confirmedCount', { count: confirmAll.data.confirmed })}
        </Alert>
      )}
      {preview && (
        <Modal
          title={
            preview.orderIds.length
              ? t('admin.orders.confirmAllTitle', { count: preview.orderIds.length })
              : t('admin.orders.confirmAllEmpty')
          }
          onClose={() => setPreview(null)}
          actions={
            <>
              <Button variant="secondary" onClick={() => setPreview(null)}>
                {t('admin.orders.cancel')}
              </Button>
              {preview.orderIds.length > 0 && (
                <Button
                  busy={confirmAll.isPending}
                  onClick={() =>
                    confirmAll.mutate(preview.orderIds, { onSuccess: () => setPreview(null) })
                  }
                >
                  {t('admin.orders.confirmAllDo')}
                </Button>
              )}
            </>
          }
        >
          {preview.orderIds.length > 0 && <KitchenCounts summary={preview.summary} />}
          <p className="text-muted mt-4 text-sm">{t('admin.orders.lateNote')}</p>
        </Modal>
      )}
    </>
  )
}

/** Marks the confirmed orders in view delivered: all of the day, or one pincode when filtered. */
function DeliverShown({
  date,
  orders,
  pincode,
}: {
  date: string
  orders: AdminOrder[]
  pincode: string
}) {
  const { t } = useTranslation()
  const deliver = useDeliverMany(date)
  const [open, setOpen] = useState(false)
  const ids = orders.filter((o) => o.order.status === 'CONFIRMED').map((o) => o.order.id)
  if (date > businessToday()) return <p className="text-muted mb-3">{t('admin.orders.notYet')}</p>
  return (
    <div className="mb-4 space-y-2">
      {ids.length > 0 && (
        <Button onClick={() => setOpen(true)}>
          {t('admin.orders.deliverShown', { count: ids.length })}
        </Button>
      )}
      {deliver.data && (
        <Alert tone="success">
          {t('admin.orders.deliveredCount', { count: deliver.data.delivered })}
        </Alert>
      )}
      {deliver.isError && (
        <Alert tone="error">{apiErrorText(deliver.error) ?? t('genericError')}</Alert>
      )}
      {open && (
        <Modal
          title={t('admin.orders.deliverTitle', { count: ids.length })}
          onClose={() => setOpen(false)}
          actions={
            <>
              <Button variant="secondary" onClick={() => setOpen(false)}>
                {t('admin.orders.cancel')}
              </Button>
              <Button
                busy={deliver.isPending}
                onClick={() => deliver.mutate(ids, { onSettled: () => setOpen(false) })}
              >
                {t('admin.orders.deliverDo')}
              </Button>
            </>
          }
        >
          <p>{t('admin.orders.deliverBody')}</p>
          {pincode && <p className="mt-2">{t('admin.orders.deliverPincode', { pincode })}</p>}
        </Modal>
      )}
    </div>
  )
}

/** Orders of a day: confirm, reject, confirm all (ADR 0007). Filter by status, pincode or one menu item. */
export function AdminOrdersPage() {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const date = params.get('date') ?? businessToday()
  const filter = (params.get('show') as Filter | null) ?? 'WAITING'
  const menuItemId = params.get('menuItemId')
  const [pincode, setPincode] = useState('')
  const orders = useAdminOrders({ date, statuses: [...filters[filter]], menuItemId })
  const noMenu = orders.error instanceof ApiError && orders.error.status === 404

  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(changes)) {
      if (v === null) next.delete(k)
      else next.set(k, v)
    }
    setParams(next, { replace: true })
  }
  const pincodes = [...new Set(orders.data?.map((o) => o.order.address.pincode) ?? [])].sort()
  const shown = orders.data?.filter((o) => !pincode || o.order.address.pincode === pincode) ?? []

  return (
    <section>
      <PageHeader title={t('admin.orders.title')} action={!noMenu && <ConfirmAll date={date} />} />
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <TextField
          type="date"
          label={t('admin.orders.date')}
          value={date}
          onChange={(e) => e.target.value && update({ date: e.target.value })}
        />
        {pincodes.length > 1 && (
          <SelectField
            label={t('admin.orders.pincode')}
            value={pincode}
            onChange={(e) => setPincode(e.target.value)}
          >
            <option value="">{t('admin.orders.allPincodes')}</option>
            {pincodes.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </SelectField>
        )}
      </div>
      <div
        role="group"
        aria-label={t('admin.orders.filters')}
        className="mb-4 grid grid-cols-3 gap-2 sm:grid-cols-5"
      >
        {(Object.keys(filters) as Filter[]).map((f) => (
          <ChoiceButton
            key={f}
            selected={filter === f}
            className="text-center"
            onClick={() => update({ show: f })}
          >
            {t(`admin.orders.filter.${f}`)}
          </ChoiceButton>
        ))}
      </div>
      {menuItemId && (
        <div className="mb-4">
          <Alert>
            <p>{t('admin.orders.filteredByItem')}</p>
            <button
              type="button"
              className="text-primary inline-flex min-h-11 items-center font-medium underline"
              onClick={() => update({ menuItemId: null })}
            >
              {t('admin.orders.clearItem')}
            </button>
          </Alert>
        </div>
      )}
      {orders.isPending && <p className="text-muted">{t('loading')}</p>}
      {noMenu && <p className="text-muted">{t('admin.orders.noMenu')}</p>}
      {orders.isError && !noMenu && <Alert tone="error">{t('genericError')}</Alert>}
      {orders.data && (
        <p className="text-muted mb-3">
          {shown.length === 0
            ? t('admin.orders.empty')
            : t('admin.orders.count', { count: shown.length })}
        </p>
      )}
      {filter === 'CONFIRMED' && orders.data && (
        <DeliverShown date={date} orders={shown} pincode={pincode} />
      )}
      <div className="space-y-3">
        {shown.map((order) => (
          <OrderCard key={order.order.id} order={order} />
        ))}
      </div>
    </section>
  )
}
