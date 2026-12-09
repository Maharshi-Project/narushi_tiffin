import { zodResolver } from '@hookform/resolvers/zod'
import { MapPin, Plus } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { TextField } from '@/components/ui/TextField'
import { applyServerFieldErrors } from '@/lib/form-errors'
import { moneyOrZeroText, requiredText } from '@/lib/form-fields'
import { formatMoney } from '@/lib/format'
import { useErrorText } from '@/lib/use-error-text'
import {
  type DeliveryArea,
  useCreateDeliveryArea,
  useDeliveryAreas,
  useUpdateDeliveryArea,
} from './api'

const schema = z.object({
  pincode: z
    .string()
    .trim()
    .regex(/^[1-9]\d{5}$/, 'validation.pincode'),
  name: requiredText(80),
  locationCharge: moneyOrZeroText,
})
type Values = z.infer<typeof schema>

function AreaForm({ area, onDone }: { area?: DeliveryArea; onDone: () => void }) {
  const { t } = useTranslation()
  const errorText = useErrorText()
  const create = useCreateDeliveryArea()
  const update = useUpdateDeliveryArea()
  const { register, handleSubmit, formState, setError } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      pincode: area?.pincode ?? '',
      name: area?.name ?? '',
      locationCharge: area?.locationCharge.toString() ?? '0',
    },
  })
  const onSubmit = handleSubmit((values) => {
    const input = {
      pincode: values.pincode,
      name: values.name,
      locationCharge: Number(values.locationCharge),
      active: area?.active ?? true,
    }
    const options = {
      onSuccess: onDone,
      onError: (e: unknown) => applyServerFieldErrors(e, setError),
    }
    if (area) update.mutate({ id: area.id, input }, options)
    else create.mutate(input, options)
  })
  return (
    <Card>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <TextField
          label={t('admin.areas.pincode')}
          inputMode="numeric"
          maxLength={6}
          readOnly={!!area}
          error={errorText(formState.errors.pincode)}
          {...register('pincode')}
        />
        <TextField
          label={t('admin.areas.name')}
          hint={t('admin.areas.nameHint')}
          error={errorText(formState.errors.name)}
          {...register('name')}
        />
        <TextField
          label={t('admin.areas.charge')}
          hint={t('admin.areas.chargeHint')}
          inputMode="decimal"
          error={errorText(formState.errors.locationCharge)}
          {...register('locationCharge')}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" busy={create.isPending || update.isPending}>
            {t('admin.areas.save')}
          </Button>
          <Button type="button" variant="secondary" onClick={onDone}>
            {t('admin.areas.cancel')}
          </Button>
        </div>
      </form>
    </Card>
  )
}

function AreaCard({ area, onEdit }: { area: DeliveryArea; onEdit: () => void }) {
  const { t } = useTranslation()
  const update = useUpdateDeliveryArea()
  return (
    <Card className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 gap-3">
        <MapPin aria-hidden className="text-muted mt-1 size-5 shrink-0" />
        <div className="space-y-1">
          <p className="font-semibold">
            {area.pincode} · {area.name}
          </p>
          <div className="flex flex-wrap gap-2 text-sm">
            <span className="text-muted">
              {area.locationCharge > 0
                ? t('admin.areas.perTiffin', { amount: formatMoney(area.locationCharge) })
                : t('admin.areas.noCharge')}
            </span>
            {!area.active && <Badge tone="warning">{t('admin.areas.off')}</Badge>}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={onEdit}>
          {t('admin.areas.edit')}
        </Button>
        <Button
          variant={area.active ? 'danger' : 'secondary'}
          busy={update.isPending}
          onClick={() =>
            update.mutate({
              id: area.id,
              input: {
                pincode: area.pincode,
                name: area.name,
                locationCharge: area.locationCharge,
                active: !area.active,
              },
            })
          }
        >
          {area.active ? t('admin.areas.switchOff') : t('admin.areas.switchOn')}
        </Button>
      </div>
    </Card>
  )
}

export function AdminDeliveryAreasPage() {
  const { t } = useTranslation()
  const areas = useDeliveryAreas()
  const [editing, setEditing] = useState<string | 'new' | null>(null)
  return (
    <section>
      <PageHeader
        title={t('admin.areas.title')}
        intro={t('admin.areas.intro')}
        action={
          editing !== 'new' && (
            <Button onClick={() => setEditing('new')}>
              <Plus aria-hidden className="size-4" />
              {t('admin.areas.add')}
            </Button>
          )
        }
      />
      {editing === 'new' && (
        <div className="mb-6">
          <AreaForm onDone={() => setEditing(null)} />
        </div>
      )}
      {areas.isPending && <p className="text-muted">{t('loading')}</p>}
      {areas.isError && <Alert tone="error">{t('genericError')}</Alert>}
      {areas.data?.length === 0 && <p className="text-muted">{t('admin.areas.empty')}</p>}
      <div className="space-y-3">
        {areas.data?.map((area) =>
          editing === area.id ? (
            <AreaForm key={area.id} area={area} onDone={() => setEditing(null)} />
          ) : (
            <AreaCard key={area.id} area={area} onEdit={() => setEditing(area.id)} />
          ),
        )}
      </div>
    </section>
  )
}
