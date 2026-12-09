import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/TextField'
import { applyServerFieldErrors } from '@/lib/form-errors'
import { useErrorText } from '@/lib/use-error-text'
import { useChangePassword, useMe } from './api'
import { changePasswordSchema, type ChangePasswordValues } from './schemas'

export function ChangePasswordPage() {
  const { t } = useTranslation()
  const errorText = useErrorText()
  const navigate = useNavigate()
  const { data: me } = useMe()
  const forced = me?.mustChangePassword ?? false
  const change = useChangePassword()
  const { register, handleSubmit, formState, setError } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
  })

  const onSubmit = handleSubmit(({ currentPassword, newPassword }) =>
    change.mutate(
      { currentPassword, newPassword },
      {
        onSuccess: () =>
          navigate(me?.role === 'ADMIN' ? '/admin/customers' : '/account', { replace: true }),
        onError: (error) => applyServerFieldErrors(error, setError),
      },
    ),
  )

  return (
    <section className="space-y-6">
      <h1 className="text-primary text-2xl font-semibold">{t('changePassword.title')}</h1>
      {forced && <Alert>{t('changePassword.forcedIntro')}</Alert>}
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <TextField
          label={forced ? t('fields.temporaryPassword') : t('fields.currentPassword')}
          type="password"
          autoComplete="current-password"
          error={errorText(formState.errors.currentPassword)}
          {...register('currentPassword')}
        />
        <TextField
          label={t('fields.newPassword')}
          type="password"
          autoComplete="new-password"
          hint={t('fields.newPasswordHint')}
          error={errorText(formState.errors.newPassword)}
          {...register('newPassword')}
        />
        <TextField
          label={t('fields.confirmPassword')}
          type="password"
          autoComplete="new-password"
          error={errorText(formState.errors.confirmPassword)}
          {...register('confirmPassword')}
        />
        <Button type="submit" width="full" busy={change.isPending}>
          {t('changePassword.submit')}
        </Button>
      </form>
    </section>
  )
}
