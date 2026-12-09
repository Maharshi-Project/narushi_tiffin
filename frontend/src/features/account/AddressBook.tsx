import { zodResolver } from '@hookform/resolvers/zod'
import { MapPin } from 'lucide-react'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { applyServerFieldErrors } from '@/lib/form-errors'
import { addressSchema, type AddressValues } from '../auth/schemas'
import { AddressFormFields } from './AddressFormFields'
import {
  type Address,
  useAddAddress,
  useAddresses,
  useMakeDefaultAddress,
  useRemoveAddress,
  useUpdateAddress,
} from './api'

function AddressForm({ initial, onDone }: { initial?: Address; onDone: () => void }) {
  const { t } = useTranslation()
  const add = useAddAddress()
  const update = useUpdateAddress()
  const { register, handleSubmit, formState, setError, setValue, control } = useForm<AddressValues>(
    {
      resolver: zodResolver(addressSchema),
      defaultValues: initial ? { ...initial, label: initial.label ?? '' } : undefined,
    },
  )
  const label = useWatch({ control, name: 'label' })
  const onSubmit = handleSubmit((fields) => {
    const options = {
      onSuccess: onDone,
      onError: (e: unknown) => applyServerFieldErrors(e, setError),
    }
    if (initial) update.mutate({ id: initial.id, fields }, options)
    else add.mutate(fields, options)
  })
  return (
    <Card>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <AddressFormFields
          register={register}
          errors={formState.errors}
          currentLabel={label}
          onPickLabel={(label) => setValue('label', label, { shouldDirty: true })}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" busy={add.isPending || update.isPending}>
            {t('account.save')}
          </Button>
          <Button type="button" variant="secondary" onClick={onDone}>
            {t('account.cancel')}
          </Button>
        </div>
      </form>
    </Card>
  )
}

function AddressCard({ address, onEdit }: { address: Address; onEdit: () => void }) {
  const { t } = useTranslation()
  const makeDefault = useMakeDefaultAddress()
  const remove = useRemoveAddress()
  return (
    <Card className="space-y-3">
      <div className="flex gap-3">
        <MapPin aria-hidden className="text-muted mt-1 size-5 shrink-0" />
        <address className="not-italic">
          {address.label && <strong className="block">{address.label}</strong>}
          {address.houseNumber}, {address.buildingOrSociety}
          <br />
          {address.locality}, {address.cityArea} – {address.pincode}
        </address>
      </div>
      <div className="flex flex-wrap gap-2">
        {address.isDefault && <Badge tone="success">{t('account.default')}</Badge>}
        {!address.pincodeServed && <Badge tone="warning">{t('account.notServed')}</Badge>}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={onEdit}>
          {t('account.edit')}
        </Button>
        {!address.isDefault && (
          <>
            <Button
              variant="secondary"
              busy={makeDefault.isPending}
              onClick={() => makeDefault.mutate(address.id)}
            >
              {t('account.makeDefault')}
            </Button>
            <Button
              variant="danger"
              busy={remove.isPending}
              onClick={() =>
                window.confirm(t('account.removeConfirm')) && remove.mutate(address.id)
              }
            >
              {t('account.remove')}
            </Button>
          </>
        )}
      </div>
    </Card>
  )
}

export function AddressBook() {
  const { t } = useTranslation()
  const addresses = useAddresses()
  const [editing, setEditing] = useState<string | 'new' | null>(null)

  return (
    <section className="space-y-3" aria-labelledby="addresses-heading">
      <h2 id="addresses-heading" className="text-lg font-semibold">
        {t('account.addresses')}
      </h2>
      {addresses.isError && <Alert tone="error">{t('genericError')}</Alert>}
      {addresses.data?.map((address) =>
        editing === address.id ? (
          <AddressForm key={address.id} initial={address} onDone={() => setEditing(null)} />
        ) : (
          <AddressCard key={address.id} address={address} onEdit={() => setEditing(address.id)} />
        ),
      )}
      {editing === 'new' ? (
        <AddressForm onDone={() => setEditing(null)} />
      ) : (
        <Button variant="secondary" width="full" onClick={() => setEditing('new')}>
          {t('account.add')}
        </Button>
      )}
    </section>
  )
}
