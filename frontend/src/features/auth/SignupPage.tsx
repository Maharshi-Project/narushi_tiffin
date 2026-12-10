import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { TextField } from '@/components/ui/TextField'
import { ApiError } from '@/lib/api-client'
import { applyServerFieldErrors } from '@/lib/form-errors'
import { normaliseMobile } from '@/lib/mobile'
import { useErrorText } from '@/lib/use-error-text'
import { AddressFormFields } from '../account/AddressFormFields'
import { useSignup } from './api'
import { safeNext } from './next'
import { signupSchema, type SignupValues } from './schemas'

export function SignupPage() {
  const { t } = useTranslation()
  const errorText = useErrorText()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const signup = useSignup()
  const { register, handleSubmit, formState, setError, setValue, control } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
  })

  const addressLabel = useWatch({ control, name: 'address.label' })
  const onSubmit = handleSubmit((values) =>
    signup.mutate(
      { ...values, mobile: normaliseMobile(values.mobile) ?? values.mobile },
      {
        onSuccess: () => navigate(safeNext(params.get('next')), { replace: true }),
        onError: (error) => applyServerFieldErrors(error, setError),
      },
    ),
  )

  const mobileTaken = signup.error instanceof ApiError && signup.error.code === 'MOBILE_TAKEN'
  const otherFailure =
    signup.error &&
    !mobileTaken &&
    !(signup.error instanceof ApiError && signup.error.code === 'VALIDATION_FAILED')

  return (
    <section className="space-y-6">
      <div className="space-y-2 text-center">
        <h1 className="page-title">{t('signup.title')}</h1>
        <p className="text-muted">{t('signup.intro')}</p>
      </div>
      {mobileTaken && (
        <Alert tone="error">
          <p>{t('signup.mobileTaken')}</p>
          <Link
            to="/login"
            className="text-primary inline-flex min-h-11 items-center font-medium underline"
          >
            {t('signup.loginInstead')}
          </Link>
        </Alert>
      )}
      {otherFailure && <Alert tone="error">{t('genericError')}</Alert>}
      <Card>
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <TextField
            label={t('fields.fullName')}
            autoComplete="name"
            error={errorText(formState.errors.fullName)}
            {...register('fullName')}
          />
          <TextField
            label={t('fields.mobile')}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            hint={t('fields.mobileHint')}
            error={errorText(formState.errors.mobile)}
            {...register('mobile')}
          />
          <TextField
            label={t('fields.password')}
            type="password"
            autoComplete="new-password"
            hint={t('fields.newPasswordHint')}
            error={errorText(formState.errors.password)}
            {...register('password')}
          />
          <fieldset className="space-y-4">
            <legend className="mb-2 text-lg font-semibold">{t('signup.addressHeading')}</legend>
            <AddressFormFields
              register={register}
              errors={formState.errors.address}
              prefix="address."
              currentLabel={addressLabel}
              onPickLabel={(label) => setValue('address.label', label, { shouldDirty: true })}
            />
          </fieldset>
          <Button type="submit" width="full" busy={signup.isPending}>
            {t('signup.submit')}
          </Button>
        </form>
      </Card>
      <p className="text-center">
        {t('signup.haveAccount')}{' '}
        <Link
          to={`/login${params.toString() ? `?${params}` : ''}`}
          className="text-primary inline-flex min-h-11 items-center font-medium underline"
        >
          {t('signup.loginLink')}
        </Link>
      </p>
      <p className="text-muted text-center">
        {t('login.justLooking')}{' '}
        <Link
          to="/menu"
          className="text-primary inline-flex min-h-11 items-center font-medium underline"
        >
          {t('login.seeMenu')}
        </Link>
      </p>
    </section>
  )
}
