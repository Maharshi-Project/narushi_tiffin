import { Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { Stepper } from '@/components/ui/Stepper'
import { formatMoney } from '@/lib/format'
import type { PublicMenu } from '../menu/api'
import { type CartTiffin, type MenuCart, tiffinSize } from './cart'

function tiffinText(tiffin: CartTiffin, menu: PublicMenu) {
  const dish = (id: string) => menu.dishes.find((d) => d.id === id)
  const base = (id: string) => menu.bases.find((b) => b.id === id)
  const pairs = tiffin.pairs.map((p) => ({ dish: dish(p.dishId), base: base(p.baseId) }))
  const available = pairs.every((p) => p.dish && p.base && !p.dish.soldOut && !p.base.soldOut)
  const text = pairs.map((p) => `${p.dish?.name ?? '?'} + ${p.base?.name ?? '?'}`).join(', ')
  return { text, available }
}

/**
 * Editable tiffin and extra lines for one day, used by the cart, checkout and order changes. {@code prices} are the
 * tiffin prices to show (standard, or with the customer's location charge).
 */
export function CartLines({
  cart,
  menu,
  prices,
  onTiffinQuantity,
  onExtraQuantity,
  checkAvailability = true,
}: {
  cart: MenuCart
  menu: PublicMenu
  prices: { half: number; full: number }
  onTiffinQuantity: (key: string, quantity: number) => void
  onExtraQuantity: (extraId: string, quantity: number) => void
  checkAvailability?: boolean
}) {
  const { t } = useTranslation()
  return (
    <ul className="divide-border divide-y">
      {cart.tiffins.map((tiffin) => {
        const { text, available } = tiffinText(tiffin, menu)
        const half = tiffinSize(tiffin.pairs) === 'HALF'
        const price = half ? prices.half : prices.full
        return (
          <li key={tiffin.key} className="space-y-2 py-3">
            <p className="font-semibold">
              {half ? t('cart.halfLine') : t('cart.fullLine')}
              <span className="text-muted text-sm font-normal">
                {' '}
                {t('cart.each', { price: formatMoney(price) })}
              </span>
            </p>
            <p>{text}</p>
            {checkAvailability && !available && (
              <p className="text-danger text-sm">{t('cart.unavailable')}</p>
            )}
            <div className="flex items-center justify-between gap-2">
              <Stepper
                value={tiffin.quantity}
                onChange={(q) => onTiffinQuantity(tiffin.key, q)}
                min={1}
                label={text}
                decreaseLabel={t('builder.decrease')}
                increaseLabel={t('builder.increase')}
              />
              <Button
                variant="ghost"
                aria-label={`${t('cart.remove')}: ${text}`}
                onClick={() => onTiffinQuantity(tiffin.key, 0)}
              >
                <Trash2 aria-hidden className="size-4" />
                {t('cart.remove')}
              </Button>
            </div>
          </li>
        )
      })}
      {cart.extras.map((line) => {
        const extra = menu.extras.find((e) => e.id === line.extraId)
        const name = extra?.name ?? '?'
        return (
          <li key={line.extraId} className="space-y-2 py-3">
            <p className="font-semibold">
              {name}
              {extra && (
                <span className="text-muted text-sm font-normal">
                  {' '}
                  {t('cart.each', { price: formatMoney(extra.price) })}
                </span>
              )}
            </p>
            {checkAvailability && (!extra || extra.soldOut) && (
              <p className="text-danger text-sm">{t('cart.unavailable')}</p>
            )}
            <div className="flex items-center justify-between gap-2">
              <Stepper
                value={line.quantity}
                onChange={(q) => onExtraQuantity(line.extraId, q)}
                min={1}
                label={name}
                decreaseLabel={t('builder.decrease')}
                increaseLabel={t('builder.increase')}
              />
              <Button
                variant="ghost"
                aria-label={`${t('cart.remove')}: ${name}`}
                onClick={() => onExtraQuantity(line.extraId, 0)}
              >
                <Trash2 aria-hidden className="size-4" />
                {t('cart.remove')}
              </Button>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
