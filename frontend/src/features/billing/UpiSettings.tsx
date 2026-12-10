import { Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { ApiError } from '@/lib/api-client'
import { apiErrorText } from '@/lib/api-error-text'
import { type PaymentSettings, useUploadQr } from './api'

const MAX_BYTES = 2 * 1024 * 1024

/**
 * The UPI QR image customers download from their bills (BUSINESS_RULES §11). The file is uploaded as soon as it is
 * picked, as the original bytes; the name, UPI ID and on/off switch are saved with the rest of Settings.
 */
export function QrUpload({ settings }: { settings: PaymentSettings }) {
  const { t } = useTranslation()
  const upload = useUploadQr()
  const file = useRef<HTMLInputElement>(null)
  const [fileError, setFileError] = useState<string | null>(null)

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
  )
}
