import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, MessageCircle, Phone } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { z } from 'zod'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { buttonVariants } from '@/components/ui/button-variants'
import { Card } from '@/components/ui/Card'
import { ChoiceButton } from '@/components/ui/ChoiceButton'
import { Modal } from '@/components/ui/Modal'
import { TextField } from '@/components/ui/TextField'
import { apiErrorText } from '@/lib/api-error-text'
import { applyServerFieldErrors } from '@/lib/form-errors'
import { moneyText } from '@/lib/form-fields'
import { formatDayShort, formatMoney } from '@/lib/format'
import { formatMobile } from '@/lib/mobile'
import { useErrorText } from '@/lib/use-error-text'
import { whatsappLink } from '../admin/whatsapp'
import { type BillDetail, useAddAdjustment, useAdminBill, useFinaliseBill } from './api'
import { BillBody, BillStatusBadges } from './BillParts'
import { useWeekText } from './week-text'

const adjustmentSchema = z.object({
  amount: moneyText.refine((v) => v !== '' && Number(v) > 0, 'validation.required'),
  reason: z.string().trim().min(1, 'validation.required').max(300),
})
type AdjustmentValues = z.infer<typeof adjustmentSchema>

function AdjustmentForm({ billId }: { billId: string }) {
  const { t } = useTranslation()
  const errorText = useErrorText()
  const add = useAddAdjustment(billId)
  const [type, setType] = useState<'CREDIT' | 'CHARGE'>('CREDIT')
  const { register, handleSubmit, formState, setError, reset } = useForm<AdjustmentValues>({
    resolver: zodResolver(adjustmentSchema),
    defaultValues: { amount: '', reason: '' },
  })
  const onSubmit = handleSubmit((v) =>
    add.mutate(
      { type, amount: Number(v.amount), reason: v.reason },
      {
        onSuccess: () => reset({ amount: '', reason: '' }),
        onError: (e) => applyServerFieldErrors(e, setError),
      },
    ),
  )
  return (
    <Card className="space-y-4">
      <h2 className="font-semiwide text-lg font-bold">{t('admin.billing.adjustTitle')}</h2>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <div
          role="group"
          aria-label={t('admin.billing.adjustTitle')}
          className="grid grid-cols-2 gap-2"
        >
          <ChoiceButton selected={type === 'CREDIT'} onClick={() => setType('CREDIT')}>
            {t('admin.billing.credit')}
          </ChoiceButton>
          <ChoiceButton selected={type === 'CHARGE'} onClick={() => setType('CHARGE')}>
            {t('admin.billing.charge')}
          </ChoiceButton>
        </div>
        <TextField
          label={t('admin.billing.amount')}
          inputMode="decimal"
          error={errorText(formState.errors.amount)}
          {...register('amount')}
        />
        <TextField
          label={t('admin.billing.reason')}
          maxLength={300}
          error={errorText(formState.errors.reason)}
          {...register('reason')}
        />
        {add.isSuccess && !formState.isDirty && (
          <Alert tone="success">{t('admin.billing.adjustmentAdded')}</Alert>
        )}
        {add.isError && Object.keys(formState.errors).length === 0 && (
          <Alert tone="error">{apiErrorText(add.error) ?? t('genericError')}</Alert>
        )}
        <Button type="submit" busy={add.isPending}>
          {t('admin.billing.addAdjustment')}
        </Button>
      </form>
    </Card>
  )
}

function Finalise({ detail }: { detail: BillDetail }) {
  const { t } = useTranslation()
  const finalise = useFinaliseBill()
  const [open, setOpen] = useState(false)
  if (detail.bill.status !== 'OPEN') return null
  return (
    <div className="space-y-2">
      {detail.finaliseBlock && <Alert>{detail.finaliseBlock}</Alert>}
      <Button disabled={detail.finaliseBlock !== null} onClick={() => setOpen(true)}>
        {t('admin.billing.finalise')}
      </Button>
      {finalise.isError && (
        <Alert tone="error">{apiErrorText(finalise.error) ?? t('genericError')}</Alert>
      )}
      {open && (
        <Modal
          title={t('admin.billing.finaliseTitle', { number: detail.bill.billNumber })}
          onClose={() => setOpen(false)}
          actions={
            <>
              <Button variant="secondary" onClick={() => setOpen(false)}>
                {t('admin.orders.cancel')}
              </Button>
              <Button
                busy={finalise.isPending}
                onClick={() => finalise.mutate(detail.bill.id, { onSettled: () => setOpen(false) })}
              >
                {t('admin.billing.finalise')}
              </Button>
            </>
          }
        >
          <p>{t('admin.billing.finaliseBody')}</p>
        </Modal>
      )}
    </div>
  )
}

/** One customer's bill for the admin: finalise, credits and charges, WhatsApp share, record a payment. */
export function AdminBillPage() {
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const query = useAdminBill(id!)
  const weekText = useWeekText()

  if (query.isPending) return <p className="text-muted">{t('loading')}</p>
  if (query.isError) return <Alert tone="error">{t('genericError')}</Alert>
  const detail = query.data
  const b = detail.bill
  const customer = detail.customer!
  const share = t('admin.billing.whatsappText', {
    number: b.billNumber,
    from: formatDayShort(b.weekStart),
    to: formatDayShort(b.weekEnd),
    total: formatMoney(b.total),
    paid: formatMoney(b.paid),
    balance: formatMoney(Math.max(b.balance, 0)),
    link: `${window.location.origin}/my-bills/${b.id}`,
  })

  return (
    <section className="space-y-6">
      <Link
        to={`/admin/billing?week=${b.weekStart}`}
        className="text-primary inline-flex min-h-11 items-center gap-1 font-medium"
      >
        <ArrowLeft aria-hidden className="size-4" />
        {t('admin.billing.back')}
      </Link>
      <header className="space-y-2">
        <h1 className="page-title">{customer.fullName}</h1>
        <p className="text-muted">
          {customer.customerCode}, {t('bills.number', { number: b.billNumber })}
        </p>
        <p className="font-semiwide text-lg font-bold">{weekText(b)}</p>
        <BillStatusBadges bill={b} />
        <div className="flex flex-wrap gap-x-4">
          <a
            href={`tel:${customer.mobile}`}
            className="text-primary inline-flex min-h-11 items-center gap-1 font-medium"
          >
            <Phone aria-hidden className="size-4" />
            {formatMobile(customer.mobile)}
          </a>
        </div>
      </header>
      <div className="flex flex-wrap gap-2">
        <a
          href={whatsappLink(customer.mobile, share)}
          target="_blank"
          rel="noreferrer"
          className={buttonVariants()}
        >
          <MessageCircle aria-hidden className="size-5" />
          {t('admin.billing.share')}
        </a>
        {b.balance > 0 && (
          <Link
            to={`/admin/payments?customer=${customer.id}`}
            className={buttonVariants({ variant: 'secondary' })}
          >
            {t('admin.billing.recordPayment')}
          </Link>
        )}
      </div>
      <Finalise detail={detail} />
      <Card>
        <BillBody detail={detail} />
      </Card>
      <AdjustmentForm billId={b.id} />
    </section>
  )
}
