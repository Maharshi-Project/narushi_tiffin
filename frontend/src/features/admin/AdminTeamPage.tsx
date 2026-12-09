import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/TextField'
import { ApiError } from '@/lib/api-client'
import { applyServerFieldErrors } from '@/lib/form-errors'
import { normaliseMobile } from '@/lib/mobile'
import { useErrorText } from '@/lib/use-error-text'
import { mobileField } from '../auth/schemas'
import { AdminNav } from './AdminNav'
import { useCreateAdmin } from './api'
import { TemporaryPasswordNotice } from './TemporaryPasswordNotice'

const schema = z.object({
  fullName: z.string().trim().min(1, 'validation.required').max(120),
  mobile: mobileField,
})
type Values = z.infer<typeof schema>

export function AdminTeamPage() {
  const { t } = useTranslation()
  const errorText = useErrorText()
  const create = useCreateAdmin()
  const { register, handleSubmit, formState, setError, reset } = useForm<Values>({
    resolver: zodResolver(schema),
  })

  const onSubmit = handleSubmit((values) =>
    create.mutate(
      { fullName: values.fullName, mobile: normaliseMobile(values.mobile) ?? values.mobile },
      { onSuccess: () => reset(), onError: (e) => applyServerFieldErrors(e, setError) },
    ),
  )

  const created = create.data && create.variables
  return (
    <section>
      <AdminNav />
      <h1 className="text-primary mb-2 text-2xl font-semibold">{t('admin.addAdmin')}</h1>
      <p className="mb-4">{t('admin.addAdminIntro')}</p>
      {create.error instanceof ApiError && create.error.code === 'MOBILE_TAKEN' && (
        <div className="mb-4">
          <Alert tone="error">{create.error.message}</Alert>
        </div>
      )}
      {created && (
        <div className="mb-4">
          <TemporaryPasswordNotice
            name={create.variables.fullName}
            mobile={create.variables.mobile}
            password={create.data.temporaryPassword}
          />
        </div>
      )}
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <TextField
          label={t('fields.fullName')}
          error={errorText(formState.errors.fullName)}
          {...register('fullName')}
        />
        <TextField
          label={t('fields.mobile')}
          type="tel"
          inputMode="tel"
          error={errorText(formState.errors.mobile)}
          {...register('mobile')}
        />
        <Button type="submit" width="full" busy={create.isPending}>
          {t('admin.addAdminSubmit')}
        </Button>
      </form>
    </section>
  )
}
