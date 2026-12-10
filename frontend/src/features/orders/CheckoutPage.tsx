import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { buttonVariants } from '@/components/ui/button-variants'
import { apiErrorText } from '@/lib/api-error-text'
import { useOnline } from '@/lib/use-online'
import { formatDayLong, formatMoney } from '@/lib/format'
import { useAddresses } from '../account/api'
import { useMe } from '../auth/api'
import {
  clearMenu,
  estimateTotal,
  setExtraQuantity,
  setTiffinQuantity,
  updateCart,
  useCart,
} from '../cart/cart'
import { CartLines } from '../cart/CartLines'
import { usePublicMenu } from '../menu/api'
import { AddressPicker } from './AddressPicker'
import { usePlaceOrder } from './api'
import { checkoutKey, forgetCheckoutKey, toDraft } from './draft'

/**
 * Checkout for one day's cart (BUSINESS_RULES §2, §5): choose a served address, see the tiffin price with that area's
 * location charge, place the order. No payment step: everything is settled through the weekly bill (ADR 0005).
 */
export function CheckoutPage() {
  const { t } = useTranslation()
  const online = useOnline()
  const navigate = useNavigate()
  const { date } = useParams<{ date: string }>()
  const cart = useCart().menus[date!]
  const menu = usePublicMenu(date)
  const addresses = useAddresses()
  const { data: me } = useMe()
  const place = usePlaceOrder()
  const [picked, setPicked] = useState<string | null>(null)
  const [note, setNote] = useState('')

  if (me?.customer?.approvalStatus !== 'APPROVED') {
    return (
      <section className="space-y-4">
        <h1 className="page-title">{t('checkout.title')}</h1>
        <Alert>
          {me?.customer?.approvalStatus === 'PENDING'
            ? t('cart.pendingApproval')
            : t('cart.notAllowed')}
        </Alert>
      </section>
    )
  }
  if (menu.isPending || addresses.isPending) return <p className="text-muted">{t('loading')}</p>
  if (menu.isError) return <Alert tone="error">{t('cart.menuGone')}</Alert>
  if (addresses.isError) return <Alert tone="error">{t('genericError')}</Alert>

  const served = addresses.data.filter((a) => a.pincodeServed)
  const addressId = picked ?? (served.find((a) => a.isDefault) ?? served[0])?.id ?? null
  const address = addresses.data.find((a) => a.id === addressId)
  const charge = address?.locationCharge ?? 0
  const prices = {
    half: menu.data.standardPrices.half + charge,
    full: menu.data.standardPrices.full + charge,
  }

  if (!cart || cart.tiffins.length === 0) {
    return (
      <section className="space-y-4">
        <h1 className="page-title">{t('checkout.title')}</h1>
        <p className="text-muted">{cart ? t('checkout.needTiffin') : t('checkout.emptyDay')}</p>
        <Link
          to={cart ? `/menu/${date}` : '/cart'}
          className={buttonVariants({ variant: 'secondary' })}
        >
          {t('menu.backToMenu')}
        </Link>
      </section>
    )
  }

  const total = estimateTotal(
    cart,
    prices,
    (id) => menu.data.extras.find((e) => e.id === id)?.price,
  )
  const submit = () => {
    if (!addressId) return
    place.mutate(
      {
        menuDate: date!,
        idempotencyKey: checkoutKey(date!),
        order: toDraft(cart, addressId, note),
      },
      {
        onSuccess: (order) => {
          forgetCheckoutKey(date!)
          updateCart((c) => clearMenu(c, date!))
          navigate(`/orders/${order.id}?placed=1`, { replace: true })
        },
      },
    )
  }

  return (
    <section className="space-y-6">
      <div className="space-y-1">
        <h1 className="page-title">{t('checkout.title')}</h1>
        <p className="text-lg">{t('checkout.for', { date: formatDayLong(date!) })}</p>
      </div>
      {menu.data.orderingState === 'LATE' && <Alert>{t('checkout.late')}</Alert>}
      {menu.data.orderingState === 'CLOSED' && <Alert tone="error">{t('menu.closed')}</Alert>}

      <CartLines
        cart={cart}
        menu={menu.data}
        prices={prices}
        onTiffinQuantity={(key, q) => updateCart((c) => setTiffinQuantity(c, date!, key, q))}
        onExtraQuantity={(id, q) => updateCart((c) => setExtraQuantity(c, date!, id, q))}
      />

      <AddressPicker addresses={addresses.data} value={addressId} onChange={setPicked} />

      <div className="space-y-1">
        <label htmlFor="checkout-note" className="block font-medium">
          {t('checkout.note')}
        </label>
        <textarea
          id="checkout-note"
          value={note}
          maxLength={300}
          placeholder={t('checkout.noteHint')}
          onChange={(e) => setNote(e.target.value)}
          className="border-border bg-surface min-h-20 w-full rounded-xl border p-3"
        />
      </div>

      <div className="space-y-1">
        <p className="font-semiwide text-2xl font-bold">
          {t('checkout.total', { total: formatMoney(total) })}
        </p>
        {address && charge > 0 && (
          <p className="text-muted text-sm">
            {t('checkout.areaCharge', { amount: formatMoney(charge), area: address.pincode })}
          </p>
        )}
        <p className="text-muted text-sm">{t('checkout.noPayment')}</p>
      </div>

      {place.isError && (
        <Alert tone="error">{apiErrorText(place.error) ?? t('genericError')}</Alert>
      )}
      {!online && <Alert>{t('offline.checkout')}</Alert>}
      <Button
        width="full"
        busy={place.isPending}
        disabled={!online || !addressId || menu.data.orderingState === 'CLOSED'}
        onClick={submit}
      >
        {t('checkout.place')}
      </Button>
    </section>
  )
}
