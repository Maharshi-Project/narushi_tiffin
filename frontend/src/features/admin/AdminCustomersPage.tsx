import { Check, MessageCircle, Phone } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ChoiceButton } from '@/components/ui/ChoiceButton'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { TextField } from '@/components/ui/TextField'
import { formatMobile } from '@/lib/mobile'
import { cn } from '@/lib/utils'
import type { ApprovalStatus } from '../auth/api'
import {
  type AdminCustomer,
  type Decision,
  type TemporaryPassword,
  useAdminCustomers,
  useDecideCustomer,
  useDecideMany,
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

/** A 44px tap target drawn as a checkbox (a native one is too small to tap reliably). */
function SelectBox({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (value: boolean) => void
  label: string
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="-m-2 inline-flex size-11 shrink-0 items-center justify-center rounded-lg"
    >
      <span
        aria-hidden
        className={cn(
          'inline-flex size-6 items-center justify-center rounded-md border-2',
          checked ? 'border-primary bg-primary text-surface' : 'border-border bg-surface',
        )}
      >
        {checked && <Check className="size-4" strokeWidth={3} />}
      </span>
    </button>
  )
}

function CustomerCard({
  customer,
  selected,
  onSelect,
}: {
  customer: AdminCustomer
  selected?: boolean
  onSelect?: (value: boolean) => void
}) {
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
    <Card
      role="article"
      aria-labelledby={`customer-${customer.id}`}
      className={cn('space-y-3', selected && 'border-primary')}
    >
      <div className="flex items-start gap-3">
        {onSelect && (
          <SelectBox
            checked={!!selected}
            onChange={onSelect}
            label={t('admin.select', { name: customer.fullName })}
          />
        )}
        <div className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-2">
          <h2 id={`customer-${customer.id}`} className="font-semiwide text-lg font-bold">
            {customer.fullName}
          </h2>
          <span className="text-muted text-sm">{customer.customerCode}</span>
        </div>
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

function matches(c: AdminCustomer, query: string) {
  const q = query.trim().toLowerCase()
  if (!q) return true
  const digits = q.replace(/\D/g, '')
  return (
    c.fullName.toLowerCase().includes(q) ||
    c.customerCode.toLowerCase().includes(q) ||
    (digits.length > 0 && c.mobile.includes(digits)) ||
    (!!c.defaultAddress && c.defaultAddress.pincode.includes(q))
  )
}

/** Approve (pending) or block (approved) many customers after a check. */
function BulkDecision({
  decision,
  customers,
  onDone,
  label,
}: {
  decision: 'approve' | 'block'
  customers: AdminCustomer[]
  /** Called with how many customers the server changed. */
  onDone: (changed: number) => void
  label: string
}) {
  const { t } = useTranslation()
  const decide = useDecideMany()
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const count = customers.length
  const newPincodes = customers.filter((c) => c.defaultAddress && !c.defaultAddress.pincodeServed)
  return (
    <>
      <Button
        variant={decision === 'approve' ? 'primary' : 'danger'}
        disabled={count === 0}
        onClick={() => setOpen(true)}
      >
        {label}
      </Button>
      {decide.isError && <Alert tone="error">{t('genericError')}</Alert>}
      {open && (
        <Modal
          title={
            decision === 'approve'
              ? t('admin.approveTitle', { count })
              : t('admin.blockTitle', { count })
          }
          onClose={() => setOpen(false)}
          actions={
            <>
              <Button variant="secondary" onClick={() => setOpen(false)}>
                {t('admin.cancel')}
              </Button>
              <Button
                variant={decision === 'approve' ? 'primary' : 'danger'}
                busy={decide.isPending}
                onClick={() =>
                  decide.mutate(
                    { decision, customerIds: customers.map((c) => c.id), note },
                    {
                      onSettled: () => setOpen(false),
                      onSuccess: (data) => {
                        setNote('')
                        onDone(data.approved ?? data.blocked ?? 0)
                      },
                    },
                  )
                }
              >
                {decision === 'approve' ? t('admin.approve') : t('admin.block')}
              </Button>
            </>
          }
        >
          <div className="space-y-3">
            <p>{decision === 'approve' ? t('admin.approveBody') : t('admin.blockBody')}</p>
            <ul className="list-disc pl-5">
              {customers.map((c) => (
                <li key={c.id}>
                  {c.fullName} <span className="text-muted">{c.customerCode}</span>
                </li>
              ))}
            </ul>
            {decision === 'approve' && newPincodes.length > 0 && (
              <Alert>{t('admin.newPincodes', { count: newPincodes.length })}</Alert>
            )}
            {decision === 'block' && (
              <>
                <label htmlFor="bulk-note" className="block font-medium">
                  {t('admin.noteLabel')}
                </label>
                <textarea
                  id="bulk-note"
                  value={note}
                  maxLength={500}
                  onChange={(e) => setNote(e.target.value)}
                  className="border-border bg-surface min-h-20 w-full rounded-xl border p-3"
                />
              </>
            )}
          </div>
        </Modal>
      )}
    </>
  )
}

export function AdminCustomersPage() {
  const { t } = useTranslation()
  const [status, setStatus] = useState<ApprovalStatus>('PENDING')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [notice, setNotice] = useState<string | null>(null)
  const approvedDone = (count: number) => {
    setSelected(new Set())
    setNotice(t('admin.approvedCount', { count }))
  }
  const blockedDone = (count: number) => {
    setSelected(new Set())
    setNotice(t('admin.blockedCount', { count }))
  }
  const customers = useAdminCustomers(status)
  const shown = customers.data?.filter((c) => matches(c, query)) ?? []
  const selectable = status === 'PENDING' || status === 'APPROVED'
  const picked = shown.filter((c) => selected.has(c.id))
  const allPicked = shown.length > 0 && picked.length === shown.length

  const toggle = (id: string, value: boolean) =>
    setSelected((s) => {
      const next = new Set(s)
      if (value) next.add(id)
      else next.delete(id)
      return next
    })
  const changeStatus = (s: ApprovalStatus) => {
    setStatus(s)
    setSelected(new Set())
    setNotice(null)
  }

  return (
    <section>
      <PageHeader title={t('admin.customersTitle')} />
      <div
        role="group"
        aria-label={t('admin.customersTitle')}
        className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4"
      >
        {statuses.map((s) => (
          <ChoiceButton
            key={s}
            selected={status === s}
            className="text-center"
            onClick={() => changeStatus(s)}
          >
            {t(`admin.statusFilter.${s}`)}
          </ChoiceButton>
        ))}
      </div>
      <div className="mb-4">
        <TextField
          type="search"
          label={t('admin.search')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {selectable && shown.length > 0 && (
        <div className="mb-4 space-y-2">
          {/* "Select all" appears once one customer is ticked, so the list stays quiet until then. */}
          {picked.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-2">
                <SelectBox
                  checked={allPicked}
                  onChange={(v) => setSelected(v ? new Set(shown.map((c) => c.id)) : new Set())}
                  label={t('admin.selectAll')}
                />
                <span aria-hidden className="font-medium">
                  {t('admin.selectAll')}
                </span>
              </span>
              <span className="text-muted text-sm">
                {t('admin.selected', { count: picked.length })}
              </span>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {status === 'PENDING' && picked.length > 0 && (
              <BulkDecision
                decision="approve"
                customers={picked}
                onDone={approvedDone}
                label={t('admin.approveSelected', { count: picked.length })}
              />
            )}
            {status === 'PENDING' && picked.length === 0 && (
              <BulkDecision
                decision="approve"
                customers={shown}
                onDone={approvedDone}
                label={t('admin.approveAll', { count: shown.length })}
              />
            )}
            {status === 'APPROVED' && picked.length > 0 && (
              <BulkDecision
                decision="block"
                customers={picked}
                onDone={blockedDone}
                label={t('admin.blockSelected', { count: picked.length })}
              />
            )}
          </div>
        </div>
      )}
      {notice && (
        <div className="mb-4">
          <Alert tone="success">{notice}</Alert>
        </div>
      )}
      {customers.isPending && <p className="text-muted">{t('loading')}</p>}
      {customers.isError && <Alert tone="error">{t('genericError')}</Alert>}
      {customers.data?.length === 0 && <p className="text-muted">{t('admin.empty')}</p>}
      {!!customers.data?.length && shown.length === 0 && (
        <p className="text-muted">{t('admin.noMatch')}</p>
      )}
      <div className="space-y-3">
        {shown.map((customer) => (
          <CustomerCard
            key={customer.id}
            customer={customer}
            selected={selected.has(customer.id)}
            onSelect={selectable ? (v) => toggle(customer.id, v) : undefined}
          />
        ))}
      </div>
    </section>
  )
}
