import { ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { apiErrorText } from '@/lib/api-error-text'
import { formatMoney } from '@/lib/format'
import { useAddresses } from '../account/api'
import {
  addTiffin,
  type Cart,
  estimateTotal,
  setExtraQuantity,
  setTiffinQuantity,
} from '../cart/cart'
import { CartLines } from '../cart/CartLines'
import { usePublicMenu, type PublicMenu } from '../menu/api'
import { TiffinBuilder } from '../menu/TiffinBuilder'
import { AddressPicker } from './AddressPicker'
import { type Order, useEditOrder, useOrder, useRequestChange } from './api'
import { orderToCart, toDraft } from './draft'

function Editor({
  order,
  menu,
  mode,
}: {
  order: Order
  menu: PublicMenu
  mode: 'edit' | 'change'
}) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const addresses = useAddresses()
  const edit = useEditOrder(order.id)
  const request = useRequestChange(order.id)
  const [cart, setCart] = useState<Cart>(() => orderToCart(order))
  const [addressId, setAddressId] = useState(order.addressId)
  const [note, setNote] = useState(order.note ?? '')
  const day = cart.menus[order.menuDate] ?? { tiffins: [], extras: [] }
  const charge =
    addresses.data?.find((a) => a.id === addressId)?.locationCharge ?? order.locationCharge
  const prices = {
    half: menu.standardPrices.half + charge,
    full: menu.standardPrices.full + charge,
  }
  const total = estimateTotal(day, prices, (id) => menu.extras.find((e) => e.id === id)?.price)
  const mutation = mode === 'edit' ? edit : request

  const submit = () => {
    const draft = toDraft(day, addressId, note)
    const done = { onSuccess: () => navigate(`/orders/${order.id}`, { replace: true }) }
    if (mode === 'edit') edit.mutate(draft, done)
    else request.mutate({ kind: 'EDIT', proposed: draft }, done)
  }

  return (
    <div className="space-y-6">
      {mode === 'change' && <Alert>{t('orders.changeIntro')}</Alert>}
      <CartLines
        cart={day}
        menu={menu}
        prices={prices}
        onTiffinQuantity={(key, q) => setCart((c) => setTiffinQuantity(c, order.menuDate, key, q))}
        onExtraQuantity={(id, q) => setCart((c) => setExtraQuantity(c, order.menuDate, id, q))}
      />
      <TiffinBuilder
        menu={menu}
        addedText={t('builder.added')}
        onAdd={(pairs, quantity) => setCart((c) => addTiffin(c, order.menuDate, pairs, quantity))}
      />
      {menu.extras.some((e) => !e.soldOut && !day.extras.some((x) => x.extraId === e.id)) && (
        <div className="flex flex-wrap gap-2">
          {menu.extras
            .filter((e) => !e.soldOut && !day.extras.some((x) => x.extraId === e.id))
            .map((e) => (
              <Button
                key={e.id}
                variant="secondary"
                onClick={() => setCart((c) => setExtraQuantity(c, order.menuDate, e.id, 1))}
              >
                + {e.name} {formatMoney(e.price)}
              </Button>
            ))}
        </div>
      )}
      {addresses.data && (
        <AddressPicker addresses={addresses.data} value={addressId} onChange={setAddressId} />
      )}
      <div className="space-y-1">
        <label htmlFor="edit-note" className="block font-medium">
          {t('checkout.note')}
        </label>
        <textarea
          id="edit-note"
          value={note}
          maxLength={300}
          onChange={(e) => setNote(e.target.value)}
          className="border-border bg-surface min-h-20 w-full rounded-xl border p-3"
        />
      </div>
      <p className="font-semiwide text-2xl font-bold">
        {t('checkout.total', { total: formatMoney(total) })}
      </p>
      {day.tiffins.length === 0 && <Alert>{t('checkout.needTiffin')}</Alert>}
      {mutation.isError && (
        <Alert tone="error">{apiErrorText(mutation.error) ?? t('genericError')}</Alert>
      )}
      <Button
        width="full"
        busy={mutation.isPending}
        disabled={day.tiffins.length === 0}
        onClick={submit}
      >
        {mode === 'edit' ? t('orders.save') : t('orders.sendRequest')}
      </Button>
    </div>
  )
}

/** Change a PLACED order before the deadline, or ask to change a CONFIRMED one (BUSINESS_RULES §7). */
export function OrderEditPage({ mode }: { mode: 'edit' | 'change' }) {
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const order = useOrder(id!)
  const menu = usePublicMenu(order.data?.menuDate)

  let body
  if (order.isPending || (order.data && menu.isPending))
    body = <p className="text-muted">{t('loading')}</p>
  else if (order.isError || menu.isError) body = <Alert tone="error">{t('genericError')}</Alert>
  else body = <Editor order={order.data} menu={menu.data!} mode={mode} />

  return (
    <section className="space-y-6">
      <Link
        to={`/orders/${id}`}
        className="text-primary inline-flex min-h-11 items-center gap-1 font-medium"
      >
        <ArrowLeft aria-hidden className="size-4" />
        {t('orders.back')}
      </Link>
      {order.data && (
        <h1 className="page-title">
          {mode === 'edit'
            ? t('orders.editTitle', { number: order.data.orderNumber })
            : t('orders.changeTitle', { number: order.data.orderNumber })}
        </h1>
      )}
      {body}
    </section>
  )
}
