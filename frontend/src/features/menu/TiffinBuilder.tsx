import { Check } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { formatMoney } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { TiffinPairs } from '../cart/cart'
import type { PublicBase, PublicDish, PublicMenu } from './api'

type Size = 'HALF' | 'FULL'
type Picks = { main?: string; bread?: string; dal?: string; rice?: string }
type Item = { id: string; name: string; soldOut: boolean; detail: string | null }

const available = <T extends { soldOut: boolean }>(items: T[]) => items.some((i) => !i.soldOut)

/** One choice: tapping the picked item again clears it. */
function ItemGrid({
  items,
  selected,
  onPick,
}: {
  items: Item[]
  selected?: string
  onPick: (id: string | undefined) => void
}) {
  const { t } = useTranslation()
  return (
    <div className="grid grid-cols-2 gap-2">
      {items.map((item) => {
        const isSelected = selected === item.id
        return (
          <button
            key={item.id}
            type="button"
            aria-pressed={isSelected}
            disabled={item.soldOut}
            onClick={() => onPick(isSelected ? undefined : item.id)}
            className={cn(
              'flex min-h-14 items-start gap-2 rounded-xl border px-3 py-2.5 text-left transition-colors active:scale-[0.98] disabled:cursor-not-allowed',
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
                item.detail && (
                  <span
                    className={cn('block text-sm', isSelected ? 'text-surface/85' : 'text-muted')}
                  >
                    {item.detail}
                  </span>
                )
              )}
            </span>
            {isSelected && <Check aria-hidden className="mt-0.5 size-4 shrink-0" />}
          </button>
        )
      })}
    </div>
  )
}

/** A titled step of the builder; shows what was picked beside the title. */
function Step({
  title,
  picked,
  children,
}: {
  title: string
  picked?: string
  children: ReactNode
}) {
  return (
    <div role="group" aria-label={title} className="space-y-2">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-semiwide text-lg font-bold">{title}</h3>
        {picked && <span className="text-muted truncate text-sm">{picked}</span>}
      </div>
      {children}
    </div>
  )
}

/**
 * Builds one tiffin (BUSINESS_RULES §4). A Half is a sabji or dal with a bread; a Full is that Half plus a dal and a
 * rice, and is offered only when the day's menu has both. Stored as pairs: (sabji or dal + bread), then (dal + rice).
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
  const [size, setSize] = useState<Size>('HALF')
  const [picks, setPicks] = useState<Picks>({})
  const [added, setAdded] = useState(false)

  const sabji = menu.dishes.filter((d) => d.kind === 'SABJI')
  const dals = menu.dishes.filter((d) => d.kind === 'DAL')
  const breads = menu.bases.filter((b) => b.kind === 'BREAD')
  const rice = menu.bases.filter((b) => b.kind === 'RICE')
  const fullOffered = available(dals) && available(rice)
  const full = size === 'FULL' && fullOffered

  const asItem = (d: PublicDish | PublicBase): Item => ({
    id: d.id,
    name: d.name,
    soldOut: d.soldOut,
    detail: 'setSize' in d && d.setSize ? t('builder.pieces', { count: d.setSize }) : d.description,
  })
  const nameOf = (id?: string) =>
    [...menu.dishes, ...menu.bases].find((i) => i.id === id)?.name ?? undefined
  const pick = (change: Picks) => {
    setAdded(false)
    setPicks((p) => ({ ...p, ...change }))
  }

  const halfReady = !!picks.main && !!picks.bread
  const ready = halfReady && (!full || (!!picks.dal && !!picks.rice))
  const price = full ? menu.standardPrices.full : menu.standardPrices.half

  const add = () => {
    if (!ready) return
    const first = { dishId: picks.main!, baseId: picks.bread! }
    onAdd(full ? [first, { dishId: picks.dal!, baseId: picks.rice! }] : [first], 1)
    setPicks({})
    setAdded(true)
  }

  const sizes: { value: Size; label: string; contents: string; price: number }[] = [
    {
      value: 'HALF',
      label: t('builder.half'),
      contents: t('builder.halfContents'),
      price: menu.standardPrices.half,
    },
    {
      value: 'FULL',
      label: t('builder.full'),
      contents: fullOffered ? t('builder.fullContents') : t('builder.fullUnavailable'),
      price: menu.standardPrices.full,
    },
  ]

  return (
    <section aria-labelledby="builder-heading" className="space-y-6">
      <h2 id="builder-heading" className="font-semiwide text-2xl font-bold">
        {t('builder.title')}
      </h2>

      <div role="group" aria-label={t('builder.size')} className="grid grid-cols-2 gap-2">
        {sizes.map((s) => {
          const selected = (s.value === 'FULL') === full
          const disabled = s.value === 'FULL' && !fullOffered
          return (
            <button
              key={s.value}
              type="button"
              aria-pressed={selected}
              disabled={disabled}
              onClick={() => {
                setAdded(false)
                setSize(s.value)
              }}
              className={cn(
                'flex flex-col gap-1 rounded-2xl border-2 p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60',
                selected
                  ? 'border-primary bg-primary/5'
                  : 'border-border bg-surface hover:border-primary/50',
              )}
            >
              <span className="flex items-baseline justify-between gap-2">
                <span className="font-semiwide text-lg leading-tight font-bold">{s.label}</span>
                <span className="font-semibold tabular-nums">{formatMoney(s.price)}</span>
              </span>
              <span className="text-muted text-sm leading-snug">{s.contents}</span>
            </button>
          )
        })}
      </div>

      <div className="space-y-6">
        <Step title={t('builder.sabjiOrDal')} picked={nameOf(picks.main)}>
          {sabji.length > 0 && (
            <div className="space-y-1">
              {dals.length > 0 && (
                <p className="text-muted text-sm font-medium">{t('admin.catalogue.kinds.SABJI')}</p>
              )}
              <ItemGrid
                items={sabji.map(asItem)}
                selected={picks.main}
                onPick={(id) => pick({ main: id })}
              />
            </div>
          )}
          {dals.length > 0 && (
            <div className="space-y-1">
              {sabji.length > 0 && (
                <p className="text-muted text-sm font-medium">{t('admin.catalogue.kinds.DAL')}</p>
              )}
              <ItemGrid
                items={dals.map(asItem)}
                selected={picks.main}
                onPick={(id) => pick({ main: id })}
              />
            </div>
          )}
        </Step>
        <Step title={t('admin.catalogue.kinds.BREAD')} picked={nameOf(picks.bread)}>
          <ItemGrid
            items={breads.map(asItem)}
            selected={picks.bread}
            onPick={(id) => pick({ bread: id })}
          />
        </Step>
        {full && (
          <>
            <Step title={t('admin.catalogue.kinds.DAL')} picked={nameOf(picks.dal)}>
              <ItemGrid
                items={dals.map(asItem)}
                selected={picks.dal}
                onPick={(id) => pick({ dal: id })}
              />
            </Step>
            <Step title={t('admin.catalogue.kinds.RICE')} picked={nameOf(picks.rice)}>
              <ItemGrid
                items={rice.map(asItem)}
                selected={picks.rice}
                onPick={(id) => pick({ rice: id })}
              />
            </Step>
          </>
        )}
      </div>

      <div className="border-border bg-surface space-y-3 rounded-2xl border p-4">
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-semibold">{full ? t('builder.full') : t('builder.half')}</span>
          <span className="font-semiwide text-xl font-bold tabular-nums">{formatMoney(price)}</span>
        </div>
        {!ready && (
          <p className="text-muted text-sm">
            {full ? t('builder.pickFull') : t('builder.pickHalf')}
          </p>
        )}
        <Button width="full" disabled={!ready} onClick={add}>
          {full ? t('builder.addFull') : t('builder.addHalf')}
        </Button>
        {added && <Alert tone="success">{addedText ?? t('builder.added')}</Alert>}
      </div>
      <p className="text-muted text-sm">{t('menu.priceNote')}</p>
    </section>
  )
}
