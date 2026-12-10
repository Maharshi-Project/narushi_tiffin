import { Download, MessageCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { buttonVariants } from '@/components/ui/button-variants'
import { Card } from '@/components/ui/Card'
import { formatMoney } from '@/lib/format'
import { whatsappLink } from '../admin/whatsapp'
import { qrImageUrl, usePaymentInfo } from './api'

/**
 * The business QR, exactly as the admin uploaded it, with a download and a WhatsApp shortcut for the screenshot
 * (BUSINESS_RULES §11: no in-app upload or verification).
 */
export function PayPanel({ amount, billNumber }: { amount: number; billNumber: string }) {
  const { t } = useTranslation()
  const info = usePaymentInfo()
  if (info.isPending || info.isError) return null
  const i = info.data
  const whatsapp =
    i.whatsappNumber &&
    whatsappLink(
      i.whatsappNumber,
      t('bills.pay.whatsappText', { amount: formatMoney(amount), number: billNumber }),
    )

  return (
    <Card className="space-y-4">
      <h2 className="font-semiwide text-xl font-bold">{t('bills.pay.title')}</h2>
      {i.enabled && i.hasQr ? (
        <>
          <p>{t('bills.pay.steps')}</p>
          <div className="flex flex-col items-center gap-3">
            <img
              src={qrImageUrl(i.qrVersion)}
              alt={t('bills.pay.qrAlt', { name: i.displayName ?? t('appName') })}
              className="border-border w-full max-w-64 rounded-xl border bg-white p-2"
            />
            {i.displayName && <p className="font-semibold">{i.displayName}</p>}
            {i.upiId && (
              <p className="text-muted select-all">{t('bills.pay.upiId', { id: i.upiId })}</p>
            )}
          </div>
          <a
            href={qrImageUrl(i.qrVersion, true)}
            download
            className={buttonVariants({ variant: 'secondary', width: 'full' })}
          >
            <Download aria-hidden className="size-5" />
            {t('bills.pay.download')}
          </a>
        </>
      ) : (
        <p>{t('bills.pay.unavailable')}</p>
      )}
      {whatsapp && (
        <a
          href={whatsapp}
          target="_blank"
          rel="noreferrer"
          className={buttonVariants({ width: 'full' })}
        >
          <MessageCircle aria-hidden className="size-5" />
          {t('bills.pay.sendScreenshot')}
        </a>
      )}
    </Card>
  )
}
