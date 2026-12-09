import type { FieldErrors, UseFormRegister } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { TextField } from '@/components/ui/TextField'
import { useErrorText } from '@/lib/use-error-text'
import type { AddressValues } from '../auth/schemas'

type Props = {
  // Register function and errors of whichever form embeds the address, scoped by `prefix`.
  register: UseFormRegister<any> // eslint-disable-line @typescript-eslint/no-explicit-any
  errors?: FieldErrors<AddressValues>
  prefix?: string
}

/** The address fields used at signup and in the address book (BUSINESS_RULES §2). */
export function AddressFormFields({ register, errors, prefix = '' }: Props) {
  const { t } = useTranslation()
  const errorText = useErrorText()
  const name = (field: keyof AddressValues) => `${prefix}${field}`
  return (
    <>
      <TextField
        label={t('fields.houseNumber')}
        autoComplete="address-line1"
        error={errorText(errors?.houseNumber)}
        {...register(name('houseNumber'))}
      />
      <TextField
        label={t('fields.buildingOrSociety')}
        autoComplete="address-line2"
        error={errorText(errors?.buildingOrSociety)}
        {...register(name('buildingOrSociety'))}
      />
      <TextField
        label={t('fields.locality')}
        autoComplete="address-level3"
        error={errorText(errors?.locality)}
        {...register(name('locality'))}
      />
      <TextField
        label={t('fields.cityArea')}
        autoComplete="address-level2"
        error={errorText(errors?.cityArea)}
        {...register(name('cityArea'))}
      />
      <TextField
        label={t('fields.pincode')}
        inputMode="numeric"
        autoComplete="postal-code"
        maxLength={6}
        error={errorText(errors?.pincode)}
        {...register(name('pincode'))}
      />
    </>
  )
}
