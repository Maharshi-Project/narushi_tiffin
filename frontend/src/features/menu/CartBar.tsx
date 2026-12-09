import { ShoppingBag } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { cartCount, useCart } from '../cart/cart'

/** Sticky "View cart" bar at the bottom of menu screens; pads for the home indicator itself (UI_UX §9). */
export function CartBar() {
  const { t } = useTranslation()
  const count = cartCount(useCart())
  if (count === 0) return null
  return (
    <div className="sticky bottom-0 z-10 -mx-4 mt-6 px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:mx-0 md:px-0">
      <Link
        to="/cart"
        className="bg-primary text-surface hover:bg-primary-hover flex min-h-12 items-center justify-between gap-3 rounded-xl px-4 font-semibold shadow-lg"
      >
        <span className="inline-flex items-center gap-2">
          <ShoppingBag aria-hidden className="size-5" />
          {t('cart.items', { count })}
        </span>
        <span>{t('cart.view')}</span>
      </Link>
    </div>
  )
}
