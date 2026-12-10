import type { FieldErrors, FieldValues, Path, UseFormRegister } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { ChoiceButton } from '@/components/ui/ChoiceButton'
import { TextField } from '@/components/ui/TextField'
import { useErrorText } from '@/lib/use-error-text'
import type { AddressValues } from '../auth/schemas'

const quickLabels = ['home', 'office', 'work'] as const

type Props<T extends FieldValues> = {
  /** Register function of whichever form embeds the address; fields are named `${prefix}${field}`. */
  register: UseFormRegister<T>
  errors?: FieldErrors<AddressValues>
  prefix?: '' | 'address.'
  /** The label typed so far, to highlight a matching quick pick. */
  currentLabel?: string
  onPickLabel: (label: string) => void
}

/** The address fields used at signup and in the address book (BUSINESS_RULES §2). */
export function AddressFormFields<T extends FieldValues>({
  register,
  errors,
  prefix = '',
  currentLabel,
  onPickLabel,
}: Props<T>) {
  const { t } = useTranslation()
  const errorText = useErrorText()
  const name = (field: keyof AddressValues) => `${prefix}${field}` as Path<T>
  return (
    <>
      <div className="space-y-2">
        <TextField
          label={t('fields.label')}
          hint={t('fields.labelHint')}
          maxLength={30}
          error={errorText(errors?.label)}
          {...register(name('label'))}
        />
        <div className="flex flex-wrap gap-2">
          {quickLabels.map((key) => {
            const text = t(`addressLabels.${key}`)
            return (
              <ChoiceButton
                key={key}
                selected={currentLabel?.trim().toLowerCase() === text.toLowerCase()}
                onClick={() => onPickLabel(text)}
              >
                {text}
              </ChoiceButton>
            )
          })}
        </div>
      </div>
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
