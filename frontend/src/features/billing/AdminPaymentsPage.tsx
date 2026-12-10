import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, ChevronRight, MessageCircle } from 'lucide-react'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { z } from 'zod'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ChoiceButton } from '@/components/ui/ChoiceButton'
import { DateStepper } from '@/components/ui/DateStepper'
import { PageHeader } from '@/components/ui/PageHeader'
import { TextField } from '@/components/ui/TextField'
import { apiErrorText } from '@/lib/api-error-text'
import { applyServerFieldErrors } from '@/lib/form-errors'
import { businessToday, formatDayShort, formatMoney } from '@/lib/format'
import { formatMobile } from '@/lib/mobile'
import { useErrorText } from '@/lib/use-error-text'
import { whatsappLink } from '../admin/whatsapp'
import {
  type CustomerAccount,
  type Payment,
  type PaymentMethod,
  useCustomerAccount,
  useDebtors,
  useRecentPayments,
  useRecordPayment,
} from './api'
import { BillStatusBadges } from './BillParts'
import { useWeekText } from './week-text'

function PaymentList({ payments, showCustomer }: { payments: Payment[]; showCustomer?: boolean }) {
  const { t } = useTranslation()
  if (payments.length === 0) return <p className="text-muted">{t('admin.payments.noPayments')}</p>
  return (
    <ul className="divide-border divide-y">
      {payments.map((p) => (
        <li key={p.id} className="flex items-start justify-between gap-3 py-2">
          <div>
            {showCustomer && <p className="font-semibold">{p.customer.fullName}</p>}
            <p>
              {t('bills.paymentLine', {
                method: t(`bills.method.${p.method}`),
                date: formatDayShort(p.paidOn),
              })}
              {p.reference && <span className="text-muted"> ({p.reference})</span>}
            </p>
            <p className="text-muted text-sm">
              {t('admin.payments.appliedTo', {
                bills: p.allocations.map((a) => a.billNumber).join(', '),
              })}
            </p>
          </div>
          <span className="font-semibold tabular-nums">{formatMoney(p.amount)}</span>
        </li>
      ))}
    </ul>
  )
}

const amountText = z
  .string()
  .trim()
  .refine((v) => /^\d{1,7}(\.\d{1,2})?$/.test(v) && Number(v) > 0, 'validation.price')

function RecordPaymentForm({
  account,
  onSaved,
}: {
  account: CustomerAccount
  onSaved: (payment: Payment) => void
}) {
  const { t } = useTranslation()
  const errorText = useErrorText()
  const record = useRecordPayment()
  const [method, setMethod] = useState<PaymentMethod>('UPI')
  const today = businessToday()
  const schema = z.object({
    amount: amountText.refine((v) => Number(v) <= account.owed, 'admin.payments.tooMuch'),
    paidOn: z.string().refine((v) => v !== '' && v <= today, 'validation.required'),
    reference: z.string().trim().max(100),
    notes: z.string().trim().max(300),
  })
  type Values = z.infer<typeof schema>
  const { register, handleSubmit, formState, setError, reset, control } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { amount: String(account.owed), paidOn: today, reference: '', notes: '' },
  })
  const onSubmit = handleSubmit((v) =>
    record.mutate(
      {
        customerId: account.customer.id,
        amount: Number(v.amount),
        method,
        paidOn: v.paidOn,
        reference: v.reference || null,
        notes: v.notes || null,
      },
      {
        onSuccess: (payment) => {
          reset({ amount: '', paidOn: today, reference: '', notes: '' })
          onSaved(payment)
        },
        onError: (e) => applyServerFieldErrors(e, setError),
      },
    ),
  )
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <TextField
        label={t('admin.payments.amount')}
        hint={t('admin.payments.amountHint', { amount: formatMoney(account.owed) })}
        inputMode="decimal"
        error={errorText(formState.errors.amount)}
        {...register('amount')}
      />
      <div role="group" aria-label={t('admin.payments.method')} className="space-y-2">
        <p className="font-medium">{t('admin.payments.method')}</p>
        <div className="grid grid-cols-2 gap-2">
          {(['UPI', 'CASH'] as const).map((m) => (
            <ChoiceButton key={m} selected={method === m} onClick={() => setMethod(m)}>
              {t(`bills.method.${m}`)}
            </ChoiceButton>
          ))}
        </div>
      </div>
      <Controller
        control={control}
        name="paidOn"
        render={({ field }) => (
          <DateStepper
            label={t('admin.payments.paidOn')}
            value={field.value}
            max={today}
            onChange={field.onChange}
          />
        )}
      />
      <TextField
        label={t('admin.payments.reference')}
        maxLength={100}
        error={errorText(formState.errors.reference)}
        {...register('reference')}
      />
      <TextField
        label={t('admin.payments.notes')}
        maxLength={300}
        error={errorText(formState.errors.notes)}
        {...register('notes')}
      />
      {record.isError && Object.keys(formState.errors).length === 0 && (
        <Alert tone="error">{apiErrorText(record.error) ?? t('genericError')}</Alert>
      )}
      <Button type="submit" width="full" busy={record.isPending}>
        {t('admin.payments.save')}
      </Button>
    </form>
  )
}

function CustomerPayments({ customerId }: { customerId: string }) {
  const { t } = useTranslation()
  const account = useCustomerAccount(customerId)
  const weekText = useWeekText()
  // Kept here, not in the form: the form starts afresh (or goes away) once the balance changes.
  const [saved, setSaved] = useState<{ customerId: string; payment: Payment } | null>(null)
  if (account.isPending) return <p className="text-muted">{t('loading')}</p>
  if (account.isError) return <Alert tone="error">{t('genericError')}</Alert>
  const a = account.data
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h2 className="page-title">
          {t('admin.payments.recordFor', { name: a.customer.fullName })}
        </h2>
        <p className="text-muted">
          {a.customer.customerCode}, {formatMobile(a.customer.mobile)}
        </p>
        <p className="font-semiwide text-xl font-bold">
          {a.owed > 0
            ? t('admin.payments.owesNow', { amount: formatMoney(a.owed) })
            : t('admin.payments.owesNothing')}
        </p>
      </header>
      {saved?.customerId === customerId && (
        <Alert tone="success">
          {t('admin.payments.saved', { amount: formatMoney(saved.payment.amount) })}{' '}
          {t('admin.payments.appliedTo', {
            bills: saved.payment.allocations.map((b) => b.billNumber).join(', '),
          })}
        </Alert>
      )}
      {/* Keyed on the amount owed so the form starts from the new balance after each payment. */}
      {a.owed > 0 && (
        <Card>
          <RecordPaymentForm
            key={a.owed}
            account={a}
            onSaved={(payment) => setSaved({ customerId, payment })}
          />
        </Card>
      )}
      <Card className="space-y-2">
        <h3 className="font-semiwide text-lg font-bold">{t('admin.payments.bills')}</h3>
        <ul className="divide-border divide-y">
          {a.bills.map((b) => (
            <li key={b.id}>
              <Link
                to={`/admin/billing/${b.id}`}
                className="flex min-h-11 items-center justify-between gap-3 py-2"
              >
                <div className="space-y-1">
                  <p className="font-medium">{weekText(b)}</p>
                  <BillStatusBadges bill={b} />
                </div>
                <span className="tabular-nums">{formatMoney(b.total)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <Card className="space-y-2">
        <h3 className="font-semiwide text-lg font-bold">{t('admin.payments.history')}</h3>
        <PaymentList payments={a.payments} />
      </Card>
    </div>
  )
}

function Debtors({ onPick }: { onPick: (id: string) => void }) {
  const { t } = useTranslation()
  const debtors = useDebtors()
  const [search, setSearch] = useState('')
  const q = search.trim().toLowerCase()
  const shown =
    debtors.data?.filter(
      (d) =>
        !q ||
        d.customer.fullName.toLowerCase().includes(q) ||
        d.customer.customerCode.toLowerCase().includes(q) ||
        d.customer.mobile.includes(q.replace(/\s/g, '')),
    ) ?? []
  return (
    <Card className="space-y-3">
      <h2 className="font-semiwide text-lg font-bold">{t('admin.payments.owing')}</h2>
      {debtors.isPending && <p className="text-muted">{t('loading')}</p>}
      {debtors.isError && <Alert tone="error">{t('genericError')}</Alert>}
      {debtors.data?.length === 0 && <p className="text-muted">{t('admin.payments.noneOwing')}</p>}
      {(debtors.data?.length ?? 0) > 0 && (
        <TextField
          type="search"
          label={t('admin.payments.search')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      )}
      {q && shown.length === 0 && <p className="text-muted">{t('admin.payments.noMatch')}</p>}
      <ul className="divide-border divide-y">
        {shown.map((d) => (
          <li key={d.customer.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
            <button
              type="button"
              onClick={() => onPick(d.customer.id)}
              className="flex min-h-11 flex-1 items-center gap-3 text-left"
            >
              <span className="flex-1">
                <span className="block font-semibold">
                  {d.customer.fullName}{' '}
                  <span className="text-muted font-normal">{d.customer.customerCode}</span>
                </span>
                {d.overdue > 0 && (
                  <span className="text-danger block text-sm">
                    {t('admin.payments.overdue', { amount: formatMoney(d.overdue) })}
                  </span>
                )}
                {d.oldestUnpaidWeek && (
                  <span className="text-muted block text-sm">
                    {t('admin.payments.since', { date: formatDayShort(d.oldestUnpaidWeek) })}
                  </span>
                )}
              </span>
              <span className="font-semiwide text-lg font-bold tabular-nums">
                {formatMoney(d.owed)}
              </span>
              <ChevronRight aria-hidden className="text-muted size-5" />
            </button>
            {d.overdue > 0 && (
              <a
                href={whatsappLink(
                  d.customer.mobile,
                  t('admin.payments.remindText', { amount: formatMoney(d.overdue) }),
                )}
                target="_blank"
                rel="noreferrer"
                className="text-primary inline-flex min-h-11 items-center gap-1 text-sm font-medium"
              >
                <MessageCircle aria-hidden className="size-4" />
                {t('admin.payments.remind')}
              </a>
            )}
          </li>
        ))}
      </ul>
    </Card>
  )
}

/** Who owes what, and recording money received against a customer (BUSINESS_RULES §11). */
export function AdminPaymentsPage() {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const customerId = params.get('customer')
  const recent = useRecentPayments()

  if (customerId) {
    return (
      <section className="space-y-4">
        <button
          type="button"
          onClick={() => setParams({}, { replace: true })}
          className="text-primary inline-flex min-h-11 items-center gap-1 font-medium"
        >
          <ArrowLeft aria-hidden className="size-4" />
          {t('admin.payments.back')}
        </button>
        <CustomerPayments customerId={customerId} />
      </section>
    )
  }

  return (
    <section className="space-y-6">
      <PageHeader title={t('admin.payments.title')} intro={t('admin.payments.intro')} />
      <Debtors onPick={(id) => setParams({ customer: id })} />
      <Card className="space-y-2">
        <h2 className="font-semiwide text-lg font-bold">{t('admin.payments.recent')}</h2>
        {recent.isPending && <p className="text-muted">{t('loading')}</p>}
        {recent.data && <PaymentList payments={recent.data} showCustomer />}
      </Card>
    </section>
  )
}
