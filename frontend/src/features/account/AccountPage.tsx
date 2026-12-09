import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { Button } from '@/components/ui/Button'
import { buttonVariants } from '@/components/ui/button-variants'
import { formatMobile } from '@/lib/mobile'
import { useLogout, useMe } from '../auth/api'
import { AddressBook } from './AddressBook'
import { ApprovalStatusCard } from './ApprovalStatusCard'

export function AccountPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { data: me } = useMe()
  const logout = useLogout()
  if (!me) return null

  return (
    <section className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-primary text-2xl font-semibold">{t('account.title')}</h1>
        <p className="font-medium">{me.fullName}</p>
        <p className="text-muted">{formatMobile(me.mobile)}</p>
      </div>
      {me.customer && <ApprovalStatusCard customer={me.customer} />}
      {me.role === 'CUSTOMER' && <AddressBook />}
      <div className="flex flex-col gap-2">
        <Link
          to="/change-password"
          className={buttonVariants({ variant: 'secondary', width: 'full' })}
        >
          {t('account.changePassword')}
        </Link>
        <Button
          variant="secondary"
          width="full"
          busy={logout.isPending}
          onClick={() =>
            logout.mutate(undefined, { onSettled: () => navigate('/', { replace: true }) })
          }
        >
          {t('nav.logout')}
        </Button>
      </div>
    </section>
  )
}
