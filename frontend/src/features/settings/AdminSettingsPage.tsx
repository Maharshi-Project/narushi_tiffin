import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { z } from 'zod'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { buttonVariants } from '@/components/ui/button-variants'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { TextField } from '@/components/ui/TextField'
import { applyServerFieldErrors } from '@/lib/form-errors'
import { moneyText, timeText } from '@/lib/form-fields'
import { formatMobile, normaliseMobile } from '@/lib/mobile'
import { useErrorText } from '@/lib/use-error-text'
import { UpiSettings } from '../billing/UpiSettings'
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
  })
  .refine((v) => v.defaultDeadlineTime <= v.defaultClosingTime, {
    message: 'validation.deadlineAfterClosing',
    path: ['defaultDeadlineTime'],
  })
type Values = z.infer<typeof schema>

function SettingsForm({ settings }: { settings: BusinessSettings }) {
  const { t } = useTranslation()
  const errorText = useErrorText()
  const save = useSaveSettings()
  const { register, handleSubmit, formState, setError, reset } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      ...settings,
      standardHalfPrice: settings.standardHalfPrice.toString(),
      standardFullPrice: settings.standardFullPrice.toString(),
      whatsappNumber: settings.whatsappNumber ? formatMobile(settings.whatsappNumber) : '',
    },
  })
  const onSubmit = handleSubmit((v) =>
    save.mutate(
      {
        ...v,
        standardHalfPrice: Number(v.standardHalfPrice),
        standardFullPrice: Number(v.standardFullPrice),
        whatsappNumber: v.whatsappNumber
          ? (normaliseMobile(v.whatsappNumber) ?? v.whatsappNumber)
          : null,
      },
      { onSuccess: () => reset(v), onError: (e) => applyServerFieldErrors(e, setError) },
    ),
  )
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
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
      {save.isSuccess && !formState.isDirty && (
        <Alert tone="success">{t('admin.settings.saved')}</Alert>
      )}
      {save.isError && Object.keys(formState.errors).length === 0 && (
        <Alert tone="error">{t('genericError')}</Alert>
      )}
      <Button type="submit" width="full" busy={save.isPending}>
        {t('admin.settings.save')}
      </Button>
    </form>
  )
}

export function AdminSettingsPage() {
  const { t } = useTranslation()
  const settings = useSettings()
  return (
    <section className="space-y-6">
      <PageHeader title={t('admin.settings.title')} intro={t('admin.settings.intro')} />
      {settings.isPending && <p className="text-muted">{t('loading')}</p>}
      {settings.isError && <Alert tone="error">{t('genericError')}</Alert>}
      {settings.data && <SettingsForm settings={settings.data} />}
      <UpiSettings />
      <Card className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{t('admin.settings.team')}</h2>
        <Link to="/admin/team" className={buttonVariants({ variant: 'secondary' })}>
          {t('admin.settings.teamLink')}
        </Link>
      </Card>
    </section>
  )
}
