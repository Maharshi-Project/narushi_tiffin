import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { Switch } from '@/components/ui/Switch'
import { TextField } from '@/components/ui/TextField'
import { UnsavedChangesPrompt } from '@/components/ui/UnsavedChangesPrompt'
import { applyServerFieldErrors } from '@/lib/form-errors'
import { moneyText, timeText } from '@/lib/form-fields'
import { formatMobile, normaliseMobile } from '@/lib/mobile'
import { useErrorText } from '@/lib/use-error-text'
import { type PaymentSettings, usePaymentSettings, useSavePaymentSettings } from '../billing/api'
import { QrUpload } from '../billing/UpiSettings'
import { type BusinessSettings, useSaveSettings, useSettings } from './api'

const schema = z
  .object({
    defaultDeadlineTime: timeText,
    defaultClosingTime: timeText,
    standardHalfPrice: moneyText.refine((v) => v !== '', 'validation.required'),
    standardFullPrice: moneyText.refine((v) => v !== '', 'validation.required'),
    confirmedByText: z.string().trim().max(60),
    whatsappNumber: z
      .string()
      .trim()
      .refine((v) => v === '' || normaliseMobile(v) !== null, 'validation.mobile'),
    // UPI details (saved to /api/admin/payment-settings; names match its field errors)
    displayName: z.string().trim().max(100),
    upiId: z.string().trim().max(100),
    enabled: z.boolean(),
  })
  .refine((v) => v.defaultDeadlineTime <= v.defaultClosingTime, {
    message: 'validation.deadlineAfterClosing',
    path: ['defaultDeadlineTime'],
  })
type Values = z.infer<typeof schema>

const upiFields = ['displayName', 'upiId', 'enabled'] as const

/** Order times, prices, contact and UPI details, saved together with one button (BUSINESS_RULES §11). */
function SettingsForm({
  settings,
  payment,
}: {
  settings: BusinessSettings
  payment: PaymentSettings
}) {
  const { t } = useTranslation()
  const errorText = useErrorText()
  const save = useSaveSettings()
  const saveUpi = useSavePaymentSettings()
  const [result, setResult] = useState<'saved' | 'failed' | null>(null)
  const { register, handleSubmit, formState, setError, reset, control } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      ...settings,
      standardHalfPrice: settings.standardHalfPrice.toString(),
      standardFullPrice: settings.standardFullPrice.toString(),
      whatsappNumber: settings.whatsappNumber ? formatMobile(settings.whatsappNumber) : '',
      displayName: payment.displayName ?? '',
      upiId: payment.upiId ?? '',
      enabled: payment.enabled,
    },
  })
  const dirty = formState.isDirty

  /** Saves only the parts that changed; true when everything saved. */
  const saveAll = async (v: Values) => {
    const upiChanged = upiFields.some((f) => formState.dirtyFields[f])
    const businessChanged = Object.keys(formState.dirtyFields).some(
      (f) => !(upiFields as readonly string[]).includes(f),
    )
    try {
      if (businessChanged) {
        await save.mutateAsync({
          defaultDeadlineTime: v.defaultDeadlineTime,
          defaultClosingTime: v.defaultClosingTime,
          standardHalfPrice: Number(v.standardHalfPrice),
          standardFullPrice: Number(v.standardFullPrice),
          confirmedByText: v.confirmedByText,
          whatsappNumber: v.whatsappNumber
            ? (normaliseMobile(v.whatsappNumber) ?? v.whatsappNumber)
            : null,
        })
      }
      if (upiChanged) {
        await saveUpi.mutateAsync({
          upiId: v.upiId,
          displayName: v.displayName,
          enabled: v.enabled,
        })
      }
      reset(v)
      setResult('saved')
      return true
    } catch (e) {
      setResult(applyServerFieldErrors(e, setError) ? null : 'failed')
      return false
    }
  }
  const submit = () =>
    new Promise<boolean>((resolve) => {
      setResult(null)
      void handleSubmit(
        async (v) => resolve(await saveAll(v)),
        () => resolve(false),
      )()
    })
  const busy = save.isPending || saveUpi.isPending

  return (
    <>
      <UnsavedChangesPrompt when={dirty && !busy} onSave={submit} />
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
        noValidate
        className="space-y-6"
      >
        <Card className="space-y-4">
          <h2 className="text-lg font-semibold">{t('admin.settings.times')}</h2>
          <p className="text-muted text-sm">{t('admin.settings.timesHint')}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              type="time"
              label={t('admin.settings.deadline')}
              error={errorText(formState.errors.defaultDeadlineTime)}
              {...register('defaultDeadlineTime')}
            />
            <TextField
              type="time"
              label={t('admin.settings.closing')}
              error={errorText(formState.errors.defaultClosingTime)}
              {...register('defaultClosingTime')}
            />
          </div>
        </Card>
        <Card className="space-y-4">
          <h2 className="text-lg font-semibold">{t('admin.settings.prices')}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label={t('admin.settings.half')}
              inputMode="decimal"
              error={errorText(formState.errors.standardHalfPrice)}
              {...register('standardHalfPrice')}
            />
            <TextField
              label={t('admin.settings.full')}
              inputMode="decimal"
              error={errorText(formState.errors.standardFullPrice)}
              {...register('standardFullPrice')}
            />
          </div>
        </Card>
        <Card className="space-y-4">
          <TextField
            label={t('admin.settings.confirmedBy')}
            hint={t('admin.settings.confirmedByHint')}
            error={errorText(formState.errors.confirmedByText)}
            {...register('confirmedByText')}
          />
          <TextField
            label={t('admin.settings.whatsapp')}
            type="tel"
            inputMode="tel"
            error={errorText(formState.errors.whatsappNumber)}
            {...register('whatsappNumber')}
          />
        </Card>
        <Card className="space-y-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">{t('admin.settings.upi.title')}</h2>
            <p className="text-muted text-sm">{t('admin.settings.upi.intro')}</p>
          </div>
          <QrUpload settings={payment} />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label={t('admin.settings.upi.displayName')}
              maxLength={100}
              error={errorText(formState.errors.displayName)}
              {...register('displayName')}
            />
            <TextField
              label={t('admin.settings.upi.upiId')}
              maxLength={100}
              autoCapitalize="none"
              error={errorText(formState.errors.upiId)}
              {...register('upiId')}
            />
          </div>
          <Controller
            control={control}
            name="enabled"
            render={({ field }) => (
              <Switch
                checked={field.value}
                onChange={field.onChange}
                label={t('admin.settings.upi.show')}
                onText={`${t('admin.settings.upi.show')}: ${t('admin.settings.upi.shown')}`}
                offText={`${t('admin.settings.upi.show')}: ${t('admin.settings.upi.hidden')}`}
              />
            )}
          />
          {formState.errors.enabled && (
            <Alert tone="error">{errorText(formState.errors.enabled)}</Alert>
          )}
        </Card>
        {result === 'saved' && !dirty && <Alert tone="success">{t('admin.settings.saved')}</Alert>}
        {result === 'failed' && <Alert tone="error">{t('genericError')}</Alert>}
        <Button type="submit" width="full" busy={busy}>
          {t('admin.settings.save')}
        </Button>
      </form>
    </>
  )
}

export function AdminSettingsPage() {
  const { t } = useTranslation()
  const settings = useSettings()
  const payment = usePaymentSettings()
  return (
    <section className="space-y-6">
      <PageHeader title={t('admin.settings.title')} intro={t('admin.settings.intro')} />
      {(settings.isPending || payment.isPending) && <p className="text-muted">{t('loading')}</p>}
      {(settings.isError || payment.isError) && <Alert tone="error">{t('genericError')}</Alert>}
      {settings.data && payment.data && (
        <SettingsForm settings={settings.data} payment={payment.data} />
      )}
    </section>
  )
}
