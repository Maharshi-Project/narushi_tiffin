import { Check, Plus, X } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Stepper } from '@/components/ui/Stepper'
import { formatMoney } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { Pair, TiffinPairs } from '../cart/cart'
import type { PublicBase, PublicDish, PublicMenu } from './api'

type Draft = { dishId?: string; baseId?: string }
const complete = (p: Draft): p is Pair => !!p.dishId && !!p.baseId

/** Brushed stainless steel: the one place the steel tokens are used. */
const steel =
  'bg-[linear-gradient(180deg,var(--color-steel-light)_0%,var(--color-steel)_55%,var(--color-steel-light)_100%)]'

function Tier({
  index,
  pair,
  dish,
  base,
  active,
  onSelect,
  onRemove,
}: {
  index: number
  pair: Draft
  dish?: PublicDish
  base?: PublicBase
  active: boolean
  onSelect: () => void
  onRemove?: () => void
}) {
  const { t } = useTranslation()
  const filled = complete(pair)
  return (
    <div className="animate-tier-in relative">
      <button
        type="button"
        aria-pressed={active}
        aria-label={t('builder.editPair', { n: index + 1 })}
        onClick={onSelect}
        className={cn(
          'border-steel-dark text-steel-ink relative flex min-h-16 w-full flex-col justify-center rounded-2xl border px-5 py-2 text-left shadow-[inset_0_-3px_0_rgb(0_0_0/0.08)]',
          steel,
          active && 'ring-primary ring-offset-background ring-3 ring-offset-2',
        )}
      >
        <span className="text-steel-ink/70 text-sm">{t('builder.pair', { n: index + 1 })}</span>
        {filled || dish || base ? (
          <span className="text-text leading-tight font-semibold">
            {dish?.name ?? '…'} <span className="font-normal">+</span> {base?.name ?? '…'}
            {base?.setSize && (
              <span className="text-steel-ink/80 font-normal">
                {' '}
                · {t('builder.pieces', { count: base.setSize })}
              </span>
            )}
          </span>
        ) : (
          <span className="font-medium">{t('builder.emptyPair')}</span>
        )}
      </button>
      {onRemove && (
        <button
          type="button"
          aria-label={t('builder.removeSecond')}
          onClick={onRemove}
          className="bg-surface border-steel-dark text-steel-ink absolute top-1/2 -right-3 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-full border"
        >
          <X aria-hidden className="size-4" />
        </button>
      )}
    </div>
  )
}

function Choices<T extends { id: string; name: string; soldOut: boolean }>({
  label,
  heading,
  items,
  selected,
  onPick,
  detail,
}: {
  label: string
  heading: string
  items: T[]
  selected?: string
  onPick: (id: string) => void
  detail?: (item: T) => string | null
}) {
  const { t } = useTranslation()
  return (
    <div role="group" aria-label={label} className="space-y-2">
      <p className="text-muted text-sm font-medium">{heading}</p>
      <div className="grid grid-cols-2 gap-2">
        {items.map((item) => {
          const isSelected = selected === item.id
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={isSelected}
              disabled={item.soldOut}
              onClick={() => onPick(item.id)}
              className={cn(
                'flex min-h-12 items-start gap-2 rounded-xl border px-3 py-2 text-left transition-colors disabled:cursor-not-allowed',
                isSelected
                  ? 'border-primary bg-primary text-surface'
                  : 'border-border bg-surface hover:border-primary/50',
                item.soldOut && 'opacity-60',
              )}
            >
              <span className="min-w-0 flex-1">
                <span className="block leading-tight font-semibold">{item.name}</span>
                {item.soldOut ? (
                  <span className="block text-sm">{t('menu.soldOut')}</span>
                ) : (
                  detail?.(item) && (
                    <span
                      className={cn('block text-sm', isSelected ? 'text-surface/85' : 'text-muted')}
                    >
                      {detail(item)}
                    </span>
                  )
                )}
              </span>
              {isSelected && <Check aria-hidden className="mt-0.5 size-4 shrink-0" />}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/**
 * Builds one tiffin as a stack of steel tiers, one tier per pair (BUSINESS_RULES §4): a dish + a base fills a tier,
 * a second tier turns a Half into a Full, and there is never a third.
 */
export function TiffinBuilder({
  menu,
  onAdd,
  addedText,
}: {
  menu: PublicMenu
  /** Where finished tiffins go: the cart, or an order being edited. */
  onAdd: (pairs: TiffinPairs, quantity: number) => void
  addedText?: string
}) {
  const { t } = useTranslation()
  const [pairs, setPairs] = useState<Draft[]>([{}])
  const [active, setActive] = useState(0)
  const [quantity, setQuantity] = useState(1)
  const [added, setAdded] = useState(false)

  const dish = (id?: string) => menu.dishes.find((d) => d.id === id)
  const base = (id?: string) => menu.bases.find((b) => b.id === id)
  const setPair = (change: Draft) => {
    setAdded(false)
    setPairs((current) => current.map((p, i) => (i === active ? { ...p, ...change } : p)))
  }
  const ready = pairs.every(complete)
  const full = pairs.length === 2
  const price = full ? menu.standardPrices.full : menu.standardPrices.half
  const current = pairs[active]!

  const add = () => {
    if (!ready) return
    onAdd(pairs as TiffinPairs, quantity)
    setPairs([{}])
    setActive(0)
    setQuantity(1)
    setAdded(true)
  }

  return (
    <section aria-labelledby="builder-heading" className="space-y-5">
      <div className="space-y-1">
        <h2 id="builder-heading" className="font-semiwide text-2xl font-bold">
          {t('builder.title')}
        </h2>
        <p className="text-muted">{t('builder.pairRule')}</p>
      </div>

      <div className="grid gap-6 sm:grid-cols-[minmax(0,15rem)_1fr] sm:items-start">
        {/* The tiffin: handle, lid, a tier per pair, and a dashed place for the second tier. */}
        <div className="mx-auto w-full max-w-60 sm:sticky sm:top-6">
          <div aria-hidden className="relative mx-auto h-9 w-24">
            <div className="border-steel-dark absolute inset-x-0 top-0 h-9 rounded-t-full border-4 border-b-0" />
          </div>
          <div
            aria-hidden
            className={cn('border-steel-dark mx-3 h-4 rounded-t-xl border border-b-0', steel)}
          />
          <div className="space-y-2">
            <div className="relative space-y-2">
              {/* The two side rods that hold a dabba's tiers together. */}
              <div
                aria-hidden
                className="bg-steel-dark absolute -top-3 bottom-3 -left-1.5 w-1.5 rounded-full"
              />
              <div
                aria-hidden
                className="bg-steel-dark absolute -top-3 -right-1.5 bottom-3 w-1.5 rounded-full"
              />
              {pairs.map((pair, index) => (
                <Tier
                  key={index}
                  index={index}
                  pair={pair}
                  dish={dish(pair.dishId)}
                  base={base(pair.baseId)}
                  active={active === index}
                  onSelect={() => setActive(index)}
                  onRemove={
                    index === 1
                      ? () => {
                          setPairs((p) => p.slice(0, 1))
                          setActive(0)
                        }
                      : undefined
                  }
                />
              ))}
            </div>
            {!full && (
              <button
                type="button"
                disabled={!complete(pairs[0]!)}
                onClick={() => {
                  setAdded(false)
                  setPairs((p) => [...p, {}])
                  setActive(1)
                }}
                className="border-steel-dark text-steel-ink hover:bg-steel-light flex min-h-16 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 text-center font-medium disabled:opacity-50"
              >
                <Plus aria-hidden className="size-5 shrink-0" />
                {t('builder.addSecond')}
              </button>
            )}
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-2 text-center">
            {(
              [
                ['builder.half', menu.standardPrices.half, !full],
                ['builder.full', menu.standardPrices.full, full],
              ] as const
            ).map(([label, amount, current]) => (
              <div
                key={label}
                className={cn(
                  'rounded-xl border-2 px-2 py-1',
                  current ? 'border-primary text-text' : 'text-muted border-transparent',
                )}
              >
                <dt className="font-semiwide font-bold">{t(label)}</dt>
                <dd>{t('builder.priceFrom', { price: formatMoney(amount) })}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="space-y-5">
          <Choices
            label={`${t('builder.pair', { n: active + 1 })}: ${t('builder.chooseDish')}`}
            heading={t('builder.chooseDish')}
            items={menu.dishes}
            selected={current.dishId}
            onPick={(id) => setPair({ dishId: id })}
            detail={(d) => d.description}
          />
          <Choices
            label={`${t('builder.pair', { n: active + 1 })}: ${t('builder.chooseBase')}`}
            heading={t('builder.chooseBase')}
            items={menu.bases}
            selected={current.baseId}
            onPick={(id) => setPair({ baseId: id })}
            detail={(b) => (b.setSize ? t('menu.pieces', { count: b.setSize }) : b.description)}
          />

          <div className="border-border space-y-3 border-t pt-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Stepper
                value={quantity}
                onChange={setQuantity}
                min={1}
                label={t('builder.quantity')}
                decreaseLabel={t('builder.decrease')}
                increaseLabel={t('builder.increase')}
              />
              <span className="text-lg font-semibold">{formatMoney(price * quantity)}</span>
            </div>
            {!ready && <p className="text-muted text-sm">{t('builder.pickBoth')}</p>}
            <Button width="full" disabled={!ready} onClick={add}>
              {full ? t('builder.addFull') : t('builder.addHalf')}
            </Button>
            {added && <Alert tone="success">{addedText ?? t('builder.added')}</Alert>}
          </div>
        </div>
      </div>
      <p className="text-muted text-sm">{t('menu.priceNote')}</p>
    </section>
  )
}
