import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { TextField } from '@/components/ui/TextField'
import { ApiError } from '@/lib/api-client'
import { normaliseMobile } from '@/lib/mobile'
import { useErrorText } from '@/lib/use-error-text'
import { useLogin } from './api'
import { landingPath } from './next'
import { loginSchema, type LoginValues } from './schemas'

export function LoginPage() {
  const { t } = useTranslation()
  const errorText = useErrorText()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const login = useLogin()
  const { register, handleSubmit, formState } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  })

  const onSubmit = handleSubmit((values) =>
    login.mutate(
      { mobile: normaliseMobile(values.mobile) ?? values.mobile, password: values.password },
      { onSuccess: (me) => navigate(landingPath(me?.role, params.get('next')), { replace: true }) },
    ),
  )

  const failure =
    login.error instanceof ApiError && login.error.code === 'INVALID_CREDENTIALS'
      ? t('login.invalid')
      : login.error
        ? t('genericError')
        : null

  return (
    <section className="space-y-6">
      <div className="space-y-2 text-center">
        <h1 className="page-title">{t('login.welcome')}</h1>
        <p className="text-muted">{t('login.intro')}</p>
      </div>
      <Card className="space-y-4">
        {failure && <Alert tone="error">{failure}</Alert>}
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <TextField
            label={t('fields.mobile')}
            type="tel"
            inputMode="tel"
            autoComplete="username"
            error={errorText(formState.errors.mobile)}
            {...register('mobile')}
          />
          <TextField
            label={t('fields.password')}
            type="password"
            autoComplete="current-password"
            error={errorText(formState.errors.password)}
            {...register('password')}
          />
          <Button type="submit" width="full" busy={login.isPending}>
            {t('login.submit')}
          </Button>
        </form>
        <p className="text-muted text-sm">{t('login.forgot')}</p>
      </Card>
      <div className="text-center">
        <p>
          {t('login.noAccount')}{' '}
          <Link
            to={`/signup${params.toString() ? `?${params}` : ''}`}
            className="text-primary inline-flex min-h-11 items-center font-medium underline"
          >
            {t('login.signupLink')}
          </Link>
        </p>
        <p className="text-muted">
          {t('login.justLooking')}{' '}
          <Link
            to="/menu"
            className="text-primary inline-flex min-h-11 items-center font-medium underline"
          >
            {t('login.seeMenu')}
          </Link>
        </p>
      </div>
    </section>
  )
}
