import { Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Switch } from '@/components/ui/Switch'
import { TextField } from '@/components/ui/TextField'
import { ApiError } from '@/lib/api-client'
import { apiErrorText } from '@/lib/api-error-text'
import {
  type PaymentSettings,
  usePaymentSettings,
  useSavePaymentSettings,
  useUploadQr,
} from './api'

const MAX_BYTES = 2 * 1024 * 1024

function UpiForm({ settings }: { settings: PaymentSettings }) {
  const { t } = useTranslation()
  const save = useSavePaymentSettings()
  const upload = useUploadQr()
  const file = useRef<HTMLInputElement>(null)
  const [displayName, setDisplayName] = useState(settings.displayName ?? '')
  const [upiId, setUpiId] = useState(settings.upiId ?? '')
  const [enabled, setEnabled] = useState(settings.enabled)
  const [fileError, setFileError] = useState<string | null>(null)
  const fields = save.error instanceof ApiError ? save.error.fields : {}

  const onFile = (f: File | undefined) => {
    setFileError(null)
    if (!f) return
    if (f.size > MAX_BYTES) {
      setFileError(t('validation.qrTooLarge'))
      return
    }
    upload.mutate(f)
  }
  const uploadError =
    fileError ??
    (upload.error instanceof ApiError
      ? (upload.error.fields.file ?? apiErrorText(upload.error))
      : upload.isError
        ? t('genericError')
        : null)

  return (
    <Card className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">{t('admin.settings.upi.title')}</h2>
        <p className="text-muted text-sm">{t('admin.settings.upi.intro')}</p>
      </div>

      <div className="space-y-3">
        <p className="font-medium">{t('admin.settings.upi.qr')}</p>
        {settings.hasQr ? (
          <img
            src={`/api/admin/payment-settings/qr?v=${settings.qrVersion ?? ''}`}
            alt={t('admin.settings.upi.qrAlt')}
            className="border-border w-full max-w-48 rounded-xl border bg-white p-2"
          />
        ) : (
          <p className="text-muted">{t('admin.settings.upi.noQr')}</p>
        )}
        <p className="text-muted text-sm">{t('admin.settings.upi.qrHint')}</p>
        <input
          ref={file}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          hidden
          aria-label={t('admin.settings.upi.upload')}
          onChange={(e) => {
            onFile(e.target.files?.[0])
            e.target.value = ''
          }}
        />
        <Button variant="secondary" busy={upload.isPending} onClick={() => file.current?.click()}>
          <Upload aria-hidden className="size-5" />
          {settings.hasQr ? t('admin.settings.upi.replace') : t('admin.settings.upi.upload')}
        </Button>
        {uploadError && <Alert tone="error">{uploadError}</Alert>}
        {upload.isSuccess && !uploadError && (
          <Alert tone="success">{t('admin.settings.upi.uploaded')}</Alert>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label={t('admin.settings.upi.displayName')}
          value={displayName}
          maxLength={100}
          onChange={(e) => setDisplayName(e.target.value)}
        />
        <TextField
          label={t('admin.settings.upi.upiId')}
          value={upiId}
          maxLength={100}
          autoCapitalize="none"
          error={fields.upiId}
          onChange={(e) => setUpiId(e.target.value)}
        />
      </div>
      <Switch
        checked={enabled}
        onChange={setEnabled}
        label={t('admin.settings.upi.show')}
        onText={`${t('admin.settings.upi.show')}: ${t('admin.settings.upi.shown')}`}
        offText={`${t('admin.settings.upi.show')}: ${t('admin.settings.upi.hidden')}`}
      />
      {fields.enabled && <Alert tone="error">{fields.enabled}</Alert>}
      {save.isSuccess && <Alert tone="success">{t('admin.settings.upi.saved')}</Alert>}
      {save.isError && Object.keys(fields).length === 0 && (
        <Alert tone="error">{apiErrorText(save.error) ?? t('genericError')}</Alert>
      )}
      <Button busy={save.isPending} onClick={() => save.mutate({ upiId, displayName, enabled })}>
        {t('admin.settings.upi.save')}
      </Button>
    </Card>
  )
}

/** UPI QR, UPI ID and display name customers see on their bills (BUSINESS_RULES §11). */
export function UpiSettings() {
  const { t } = useTranslation()
  const settings = usePaymentSettings()
  if (settings.isPending) return <p className="text-muted">{t('loading')}</p>
  if (settings.isError) return <Alert tone="error">{t('genericError')}</Alert>
  return <UpiForm settings={settings.data} />
}
