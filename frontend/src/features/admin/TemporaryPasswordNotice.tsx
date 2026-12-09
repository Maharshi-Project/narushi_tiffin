import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { buttonVariants } from '@/components/ui/button-variants'
import { whatsappLink } from './whatsapp'

/** Shows a just-issued temporary password once, with a one-tap WhatsApp handoff (ADR 0006). */
export function TemporaryPasswordNotice({
  name,
  mobile,
  password,
}: {
  name: string
  mobile: string
  password: string
}) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  const message = t('admin.whatsappMessage', { password })
  return (
    <Alert tone="success">
      <p className="font-medium">{t('admin.temporaryPassword', { name, password })}</p>
      <p className="text-sm">{t('admin.temporaryPasswordHelp')}</p>
      <div className="flex flex-wrap gap-2 pt-1">
        <a
          href={whatsappLink(mobile, message)}
          target="_blank"
          rel="noreferrer"
          className={buttonVariants({ variant: 'primary' })}
        >
          {t('admin.sendOnWhatsapp')}
        </a>
        <Button
          variant="secondary"
          onClick={() => {
            void navigator.clipboard?.writeText(password).then(() => setCopied(true))
          }}
        >
          {copied ? t('admin.copied') : t('admin.copy')}
        </Button>
      </div>
    </Alert>
  )
}
