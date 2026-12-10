import { Check, MapPin } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { cn } from '@/lib/utils'
import type { Address } from '../account/api'

/** Choose where to deliver. Addresses in pincodes the kitchen does not serve cannot be chosen (BUSINESS_RULES §6). */
export function AddressPicker({
  addresses,
  value,
  onChange,
}: {
  addresses: Address[]
  value: string | null
  onChange: (id: string) => void
}) {
  const { t } = useTranslation()
  const served = addresses.filter((a) => a.pincodeServed)
  return (
    <fieldset className="space-y-2">
      <legend className="font-semiwide mb-1 text-xl font-bold">{t('checkout.address')}</legend>
      {served.length === 0 && <Alert tone="error">{t('checkout.noServedAddress')}</Alert>}
      {addresses.map((a) => {
        const selected = value === a.id
        return (
          <button
            key={a.id}
            type="button"
            aria-pressed={selected}
            disabled={!a.pincodeServed}
            onClick={() => onChange(a.id)}
            className={cn(
              'flex w-full items-start gap-3 rounded-xl border p-3 text-left disabled:cursor-not-allowed disabled:opacity-60',
              selected
                ? 'border-primary bg-surface ring-primary ring-2'
                : 'border-border bg-surface',
            )}
          >
            <MapPin aria-hidden className="text-muted mt-0.5 size-5 shrink-0" />
            <span className="min-w-0 flex-1">
              {a.label && <strong className="block">{a.label}</strong>}
              <span className="block">
                {a.houseNumber}, {a.buildingOrSociety}, {a.locality}, {a.cityArea} – {a.pincode}
              </span>
              {!a.pincodeServed && (
                <span className="text-danger block text-sm">{t('checkout.notServed')}</span>
              )}
            </span>
            {selected && <Check aria-hidden className="text-primary size-5 shrink-0" />}
          </button>
        )
      })}
      <Link
        to="/account"
        className="text-primary inline-flex min-h-11 items-center font-medium underline-offset-4 hover:underline"
      >
        {t('checkout.addAddress')}
      </Link>
    </fieldset>
  )
}
