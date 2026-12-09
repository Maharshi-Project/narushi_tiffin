import { MessageCircle, Phone } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { formatMobile } from '@/lib/mobile'
import { cn } from '@/lib/utils'
import type { ApprovalStatus } from '../auth/api'
import {
  type AdminCustomer,
  type Decision,
  type TemporaryPassword,
  useAdminCustomers,
  useDecideCustomer,
  useResetPassword,
} from './api'
import { TemporaryPasswordNotice } from './TemporaryPasswordNotice'
import { whatsappLink } from './whatsapp'

const statuses: ApprovalStatus[] = ['PENDING', 'APPROVED', 'REJECTED', 'BLOCKED']

const dateFormat = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeZone: 'Asia/Kolkata',
})

/** Decisions available from each status (mirrors Customer.approve/reject/block on the server). */
type ActionLabel = 'admin.approve' | 'admin.reject' | 'admin.block' | 'admin.unblock'

const actionsFor: Record<
  ApprovalStatus,
  { decision: Decision; label: ActionLabel; needsNote: boolean }[]
> = {
  PENDING: [
    { decision: 'approve', label: 'admin.approve', needsNote: false },
    { decision: 'reject', label: 'admin.reject', needsNote: true },
  ],
  APPROVED: [{ decision: 'block', label: 'admin.block', needsNote: true }],
  REJECTED: [{ decision: 'approve', label: 'admin.approve', needsNote: false }],
  BLOCKED: [{ decision: 'approve', label: 'admin.unblock', needsNote: false }],
}

function CustomerCard({ customer }: { customer: AdminCustomer }) {
  const { t } = useTranslation()
  const decide = useDecideCustomer()
  const reset = useResetPassword()
  const [pending, setPending] = useState<Decision | null>(null)
  const [note, setNote] = useState('')
  const [issued, setIssued] = useState<TemporaryPassword | null>(null)
  const address = customer.defaultAddress

  const run = (decision: Decision) =>
    decide.mutate(
      { id: customer.id, decision, note },
      {
        onSuccess: () => {
          setPending(null)
          setNote('')
        },
      },
    )

  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">{customer.fullName}</h2>
        <span className="text-muted text-sm">{customer.customerCode}</span>
      </div>
      <p className="text-muted text-sm">
        {t('admin.signedUp', { date: dateFormat.format(new Date(customer.signedUpAt)) })}
      </p>
      <div className="flex flex-wrap gap-2">
        <a
          href={`tel:${customer.mobile}`}
          className="text-primary inline-flex min-h-11 items-center gap-1 font-medium"
        >
          <Phone aria-hidden className="size-4" />
          {formatMobile(customer.mobile)}
        </a>
        <a
          href={whatsappLink(customer.mobile)}
          target="_blank"
          rel="noreferrer"
          className="text-primary inline-flex min-h-11 items-center gap-1 font-medium"
        >
          <MessageCircle aria-hidden className="size-4" />
          {t('admin.whatsapp')}
        </a>
      </div>
      {address && (
        <div className="space-y-2">
          <address className="not-italic">
            {address.label && <strong>{address.label}: </strong>}
            {address.houseNumber}, {address.buildingOrSociety}, {address.locality},{' '}
            {address.cityArea} – {address.pincode}
          </address>
          <Badge tone={address.pincodeServed ? 'success' : 'warning'}>
            {address.pincodeServed ? t('admin.pincodeServed') : t('admin.pincodeNew')}
          </Badge>
        </div>
      )}
      {customer.approvalNote && (
        <p className="text-muted text-sm">
          {t('approval.reason', { note: customer.approvalNote })}
        </p>
      )}

      {decide.isError && <Alert tone="error">{t('genericError')}</Alert>}
      {pending ? (
        <div className="space-y-2">
          <label className="block font-medium" htmlFor={`note-${customer.id}`}>
            {t('admin.noteLabel')}
          </label>
          <textarea
            id={`note-${customer.id}`}
            value={note}
            maxLength={500}
            onChange={(e) => setNote(e.target.value)}
            className="border-border bg-surface min-h-20 w-full rounded-xl border p-3"
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="danger" busy={decide.isPending} onClick={() => run(pending)}>
              {t('admin.confirm')}
            </Button>
            <Button variant="secondary" onClick={() => setPending(null)}>
              {t('admin.cancel')}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {actionsFor[customer.approvalStatus].map((action) => (
            <Button
              key={action.decision}
              variant={action.needsNote ? 'danger' : 'primary'}
              busy={decide.isPending && decide.variables?.decision === action.decision}
              onClick={() =>
                action.needsNote ? setPending(action.decision) : run(action.decision)
              }
            >
              {t(action.label)}
            </Button>
          ))}
          <Button
            variant="secondary"
            busy={reset.isPending}
            onClick={() =>
              window.confirm(t('admin.resetConfirm', { name: customer.fullName })) &&
              reset.mutate(customer.id, { onSuccess: setIssued })
            }
          >
            {t('admin.resetPassword')}
          </Button>
        </div>
      )}
      {issued && (
        <TemporaryPasswordNotice
          name={customer.fullName}
          mobile={customer.mobile}
          password={issued.temporaryPassword}
        />
      )}
    </Card>
  )
}

export function AdminCustomersPage() {
  const { t } = useTranslation()
  const [status, setStatus] = useState<ApprovalStatus>('PENDING')
  const customers = useAdminCustomers(status)

  return (
    <section>
      <PageHeader title={t('admin.customersTitle')} />
      <div
        role="group"
        aria-label={t('admin.customersTitle')}
        className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4"
      >
        {statuses.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={status === s}
            onClick={() => setStatus(s)}
            className={cn(
              'min-h-11 rounded-xl border px-2 text-sm font-medium',
              status === s ? 'border-primary bg-primary text-surface' : 'border-border bg-surface',
            )}
          >
            {t(`approval.${s}`)}
          </button>
        ))}
      </div>
      {customers.isPending && <p className="text-muted">{t('loading')}</p>}
      {customers.isError && <Alert tone="error">{t('genericError')}</Alert>}
      {customers.data?.length === 0 && <p className="text-muted">{t('admin.empty')}</p>}
      <div className="space-y-3">
        {customers.data?.map((customer) => (
          <CustomerCard key={customer.id} customer={customer} />
        ))}
      </div>
    </section>
  )
}
