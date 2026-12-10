import { ArrowLeft, MessageCircle, Plus, Search, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { z } from 'zod'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { SelectField } from '@/components/ui/SelectField'
import { Switch } from '@/components/ui/Switch'
import { TextField } from '@/components/ui/TextField'
import { ApiError } from '@/lib/api-client'
import { optionalWholeNumber, timeText, toNumberOrNull } from '@/lib/form-fields'
import { addDays, businessToday, formatDayLong, formatDayShort, formatMoney } from '@/lib/format'
import {
  type CatalogueItem,
  type ItemKind,
  isBase,
  itemKinds,
  useCatalogue,
} from '../catalogue/api'
import { useSettings } from '../settings/api'
import {
  type AdminMenu,
  fetchAdminMenu,
  type MenuInput,
  useAdminMenu,
  useAdminMenus,
  useCloseOrdering,
  usePublishMenu,
  useSaveMenu,
} from './api'

/** One item on the menu being built. Limits are text while editing; empty = no limit. */
type Row = {
  catalogueItemId: string
  kind: ItemKind
  name: string
  setSize: number | null
  price: number | null
  catalogueActive: boolean
  itemLimit: string
  available: boolean
  /** Used by orders: may be switched off but not removed. */
  inUse: boolean
  held: number
  menuItemId: string | null
}

type Draft = {
  deadlineTime: string
  closingTime: string
  lateOrdersEnabled: boolean
  tiffinLimit: string
  rows: Row[]
}

const kindOrder = (kind: ItemKind) => itemKinds.indexOf(kind)
const byKind = (rows: Row[]) => [...rows].sort((a, b) => kindOrder(a.kind) - kindOrder(b.kind))

const rowFromMenuItem = (i: AdminMenu['items'][number]): Row => ({
  catalogueItemId: i.catalogueItemId,
  kind: i.kind,
  name: i.name,
  setSize: i.setSize,
  price: i.price,
  catalogueActive: i.catalogueActive,
  itemLimit: i.itemLimit?.toString() ?? '',
  available: i.available,
  inUse: i.inUse,
  held: i.held,
  menuItemId: i.id,
})

const rowFromCatalogue = (i: CatalogueItem): Row => ({
  catalogueItemId: i.id,
  kind: i.kind,
  name: i.name,
  setSize: i.setSize,
  price: i.price,
  catalogueActive: i.active,
  itemLimit: '',
  available: true,
  inUse: false,
  held: 0,
  menuItemId: null,
})

const draftSchema = z
  .object({
    deadlineTime: timeText,
    closingTime: timeText,
    tiffinLimit: optionalWholeNumber,
    rows: z.array(z.object({ itemLimit: optionalWholeNumber })),
  })
  .refine((d) => d.deadlineTime <= d.closingTime, {
    message: 'validation.deadlineAfterClosing',
    path: ['deadlineTime'],
  })

/** Messages for each field path the API or Zod reported, e.g. "rows.2.itemLimit" / "items[2].itemLimit". */
type FieldErrors = Record<string, string>

function MenuBuilder({
  date,
  menu,
  initial,
  catalogue,
}: {
  date: string
  menu: AdminMenu | null
  initial: Draft
  catalogue: CatalogueItem[]
}) {
  const { t, i18n } = useTranslation()
  const tr = (key: string) => (i18n.exists(key) ? (t as (k: string) => string)(key) : key)
  const save = useSaveMenu(date)
  const publish = usePublishMenu(date)
  const close = useCloseOrdering(date)
  const today = businessToday()
  const otherMenus = useAdminMenus(addDays(today, -14), 28)

  const [draft, setDraft] = useState<Draft>(initial)
  const [timesTouched, setTimesTouched] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [problem, setProblem] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [copySource, setCopySource] = useState('')
  const [copied, setCopied] = useState(false)

  const editable = menu?.editable ?? date >= today
  const change = (patch: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...patch }))
    setDirty(true)
    setNotice(null)
  }
  const changeRow = (id: string, patch: Partial<Row>) =>
    change({ rows: draft.rows.map((r) => (r.catalogueItemId === id ? { ...r, ...patch } : r)) })

  const onMenu = new Set(draft.rows.map((r) => r.catalogueItemId))
  const query = search.trim().toLowerCase()
  const addable = catalogue.filter(
    (i) => i.active && !onMenu.has(i.id) && (!query || i.name.toLowerCase().includes(query)),
  )

  const validate = (): MenuInput | null => {
    const parsed = draftSchema.safeParse(draft)
    if (!parsed.success) {
      const found: FieldErrors = {}
      for (const issue of parsed.error.issues) found[issue.path.join('.')] ??= issue.message
      setErrors(found)
      return null
    }
    setErrors({})
    return {
      ...(timesTouched || !menu
        ? { deadlineTime: draft.deadlineTime, closingTime: draft.closingTime }
        : {}),
      lateOrdersEnabled: draft.lateOrdersEnabled,
      tiffinLimit: toNumberOrNull(draft.tiffinLimit),
      items: draft.rows.map((r) => ({
        catalogueItemId: r.catalogueItemId,
        itemLimit: isBase(r.kind) ? null : toNumberOrNull(r.itemLimit),
        available: r.available,
      })),
    }
  }

  const showApiError = (error: unknown) => {
    if (error instanceof ApiError) {
      const fields: FieldErrors = {}
      for (const [path, message] of Object.entries(error.fields)) {
        fields[path.replace(/^items\[(\d+)\]/, 'rows.$1')] = message
      }
      setErrors(fields)
      const firstField = Object.values(error.fields)[0]
      setProblem(firstField ?? error.message)
    } else {
      setProblem(t('genericError'))
    }
  }

  const onSave = async () => {
    setProblem(null)
    const input = validate()
    if (!input) return
    try {
      await save.mutateAsync(input)
      setDirty(false)
      setTimesTouched(false)
      setNotice(t('admin.menus.saved'))
    } catch (e) {
      showApiError(e)
    }
  }

  const onPublish = async () => {
    setProblem(null)
    if (!window.confirm(t('admin.menus.publishConfirm', { date: formatDayLong(date) }))) return
    try {
      if (dirty || !menu) {
        const input = validate()
        if (!input) return
        await save.mutateAsync(input)
        setDirty(false)
        setTimesTouched(false)
      }
      await publish.mutateAsync(undefined)
      setNotice(t('admin.menus.published'))
    } catch (e) {
      showApiError(e)
    }
  }

  const onClose = () => {
    if (!window.confirm(t('admin.menus.closeConfirm', { date: formatDayLong(date) }))) return
    close.mutate(undefined, {
      onSuccess: (closed) =>
        setDraft((d) => ({
          ...d,
          deadlineTime: closed.deadlineTime,
          closingTime: closed.closingTime,
        })),
      onError: showApiError,
    })
  }

  const onCopy = async () => {
    if (!copySource) return
    try {
      const source = await fetchAdminMenu(copySource)
      change({
        rows: byKind(
          source.items
            .filter((i) => i.catalogueActive)
            .map((i) => ({ ...rowFromMenuItem(i), inUse: false, held: 0, menuItemId: null })),
        ),
      })
    } catch (e) {
      showApiError(e)
    }
  }

  const link = `${window.location.origin}/menu/${date}`
  const shareText = t('admin.menus.shareText', { date: formatDayLong(date), link })

  return (
    <div className="space-y-6">
      {!editable && <Alert>{t('admin.menus.readOnly')}</Alert>}
      {!menu && editable && <Alert>{t('admin.menus.newMenu')}</Alert>}
      {menu?.status === 'PUBLISHED' && (
        <Card className="space-y-2">
          <p className="font-medium">{t('admin.menus.shareLink')}</p>
          <p className="text-muted text-sm break-all">{link}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() => void navigator.clipboard?.writeText(link).then(() => setCopied(true))}
            >
              {copied ? t('admin.menus.copied') : t('admin.menus.copyLink')}
            </Button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
              target="_blank"
              rel="noreferrer"
              className="text-primary inline-flex min-h-11 items-center gap-1 font-medium"
            >
              <MessageCircle aria-hidden className="size-4" />
              {t('admin.menus.shareWhatsapp')}
            </a>
          </div>
        </Card>
      )}

      <fieldset disabled={!editable} className="space-y-6">
        <Card className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              type="time"
              label={t('admin.menus.deadline')}
              value={draft.deadlineTime}
              error={errors.deadlineTime && tr(errors.deadlineTime)}
              onChange={(e) => {
                setTimesTouched(true)
                change({ deadlineTime: e.target.value })
              }}
            />
            <TextField
              type="time"
              label={t('admin.menus.closing')}
              value={draft.closingTime}
              error={errors.closingTime && tr(errors.closingTime)}
              onChange={(e) => {
                setTimesTouched(true)
                change({ closingTime: e.target.value })
              }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-medium">{t('admin.menus.late')}</span>
            <Switch
              checked={draft.lateOrdersEnabled}
              onChange={(v) => change({ lateOrdersEnabled: v })}
              label={t('admin.menus.late')}
              onText={t('admin.menus.lateOn')}
              offText={t('admin.menus.lateOff')}
            />
          </div>
          <TextField
            label={t('admin.menus.tiffinLimit')}
            hint={
              menu && menu.heldTiffins > 0
                ? draft.tiffinLimit
                  ? t('admin.menus.tiffinsHeld', {
                      held: menu.heldTiffins,
                      limit: draft.tiffinLimit,
                    })
                  : t('admin.menus.tiffinsHeldNoLimit', { held: menu.heldTiffins })
                : t('admin.menus.tiffinLimitHint')
            }
            inputMode="numeric"
            value={draft.tiffinLimit}
            error={errors.tiffinLimit && tr(errors.tiffinLimit)}
            onChange={(e) => change({ tiffinLimit: e.target.value })}
          />
        </Card>

        {editable && (otherMenus.data?.filter((m) => m.date !== date).length ?? 0) > 0 && (
          <Card className="space-y-3">
            <SelectField
              label={t('admin.menus.copyFrom')}
              value={copySource}
              onChange={(e) => setCopySource(e.target.value)}
            >
              <option value="">{t('admin.menus.copyChoose')}</option>
              {otherMenus.data
                ?.filter((m) => m.date !== date)
                .map((m) => (
                  <option key={m.date} value={m.date}>
                    {formatDayShort(m.date)} · {t('admin.menus.items', { count: m.itemCount })}
                  </option>
                ))}
            </SelectField>
            <Button variant="secondary" disabled={!copySource} onClick={() => void onCopy()}>
              {t('admin.menus.copy')}
            </Button>
          </Card>
        )}

        <section aria-labelledby="selected-heading" className="space-y-3">
          <h2 id="selected-heading" className="text-lg font-semibold">
            {t('admin.menus.selected')}
          </h2>
          {draft.rows.length === 0 && <p className="text-muted">{t('admin.menus.noneSelected')}</p>}
          {draft.rows.map((row, index) => {
            const limitError = errors[`rows.${index}.itemLimit`]
            const rowError = errors[`rows.${index}`]
            return (
              <Card key={row.catalogueItemId} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold">{row.name}</p>
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <Badge>{t(`admin.catalogue.kinds.${row.kind}`)}</Badge>
                      {row.setSize && (
                        <span className="text-muted">
                          {t('admin.catalogue.pieces', { count: row.setSize })}
                        </span>
                      )}
                      {row.price != null && (
                        <span className="text-muted">{formatMoney(row.price)}</span>
                      )}
                      {row.inUse && <Badge tone="success">{t('admin.menus.inUse')}</Badge>}
                      {!isBase(row.kind) && row.menuItemId && (row.held > 0 || row.itemLimit) && (
                        <span className="text-muted">
                          {row.itemLimit
                            ? t('admin.menus.held', { held: row.held, limit: row.itemLimit })
                            : t('admin.menus.heldNoLimit', { held: row.held })}
                        </span>
                      )}
                      {!row.catalogueActive && (
                        <Badge tone="warning">{t('admin.menus.catalogueOff')}</Badge>
                      )}
                    </div>
                  </div>
                  <Switch
                    checked={row.available}
                    onChange={(v) => changeRow(row.catalogueItemId, { available: v })}
                    label={`${t('admin.menus.available')}: ${row.name}`}
                    onText={t('admin.menus.available')}
                    offText={t('admin.menus.unavailable')}
                  />
                </div>
                {rowError && <p className="text-danger text-sm">{rowError}</p>}
                <div className="flex flex-wrap items-end justify-between gap-2">
                  {!isBase(row.kind) ? (
                    <div className="w-40">
                      <TextField
                        label={
                          row.kind === 'EXTRA'
                            ? t('admin.menus.limitQty')
                            : t('admin.menus.limitPairs')
                        }
                        inputMode="numeric"
                        value={row.itemLimit}
                        error={limitError && tr(limitError)}
                        onChange={(e) =>
                          changeRow(row.catalogueItemId, { itemLimit: e.target.value })
                        }
                      />
                    </div>
                  ) : (
                    <span />
                  )}
                  {row.inUse ? (
                    !row.available &&
                    row.menuItemId && (
                      <Link
                        to={`/admin/orders?date=${date}&show=ALL&menuItemId=${row.menuItemId}`}
                        className="text-primary inline-flex min-h-11 items-center font-medium underline"
                      >
                        {t('admin.menus.seeOrders')}
                      </Link>
                    )
                  ) : (
                    <Button
                      variant="ghost"
                      aria-label={`${t('admin.menus.remove')}: ${row.name}`}
                      onClick={() =>
                        change({
                          rows: draft.rows.filter((r) => r.catalogueItemId !== row.catalogueItemId),
                        })
                      }
                    >
                      <Trash2 aria-hidden className="size-4" />
                      {t('admin.menus.remove')}
                    </Button>
                  )}
                </div>
              </Card>
            )
          })}
        </section>

        {editable && (
          <section aria-labelledby="add-heading" className="space-y-3">
            <h2 id="add-heading" className="text-lg font-semibold">
              {t('admin.menus.addItems')}
            </h2>
            <div className="relative">
              <Search
                aria-hidden
                className="text-muted pointer-events-none absolute top-3 left-3 size-5"
              />
              <input
                type="search"
                aria-label={t('admin.catalogue.search')}
                placeholder={t('admin.catalogue.search')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="border-border bg-surface min-h-11 w-full rounded-xl border pr-3 pl-10"
              />
            </div>
            {addable.length === 0 && <p className="text-muted">{t('admin.menus.nothingToAdd')}</p>}
            {itemKinds.map((kind) => {
              const items = addable.filter((i) => i.kind === kind)
              if (items.length === 0) return null
              return (
                <div key={kind} className="space-y-2">
                  <p className="text-muted text-sm font-medium">
                    {t(`admin.catalogue.kinds.${kind}`)}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {items.map((item) => (
                      <Button
                        key={item.id}
                        variant="secondary"
                        onClick={() =>
                          change({ rows: byKind([...draft.rows, rowFromCatalogue(item)]) })
                        }
                      >
                        <Plus aria-hidden className="size-4" />
                        {item.name}
                      </Button>
                    ))}
                  </div>
                </div>
              )
            })}
          </section>
        )}
      </fieldset>

      {problem && <Alert tone="error">{problem}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}

      {editable && (
        <div className="bg-background sticky bottom-0 -mx-4 flex flex-wrap gap-2 px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:mx-0 md:px-0">
          <Button
            variant="secondary"
            busy={save.isPending && !publish.isPending}
            disabled={!dirty && !!menu}
            onClick={() => void onSave()}
          >
            {t('admin.menus.save')}
          </Button>
          {menu?.status !== 'PUBLISHED' && (
            <Button busy={publish.isPending} onClick={() => void onPublish()}>
              {t('admin.menus.publish')}
            </Button>
          )}
          {menu?.status === 'PUBLISHED' && menu.orderingState !== 'CLOSED' && (
            <Button variant="danger" busy={close.isPending} onClick={onClose}>
              {t('admin.menus.closeOrdering')}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

export function AdminMenuBuilderPage() {
  const { t } = useTranslation()
  const { date } = useParams<{ date: string }>()
  const menu = useAdminMenu(date!)
  const settings = useSettings()
  const catalogue = useCatalogue()

  const missing = menu.error instanceof ApiError && menu.error.status === 404
  const loading = (menu.isPending && !missing) || settings.isPending || catalogue.isPending
  const failed = (menu.isError && !missing) || settings.isError || catalogue.isError

  let body
  if (loading) body = <p className="text-muted">{t('loading')}</p>
  else if (failed) body = <Alert tone="error">{t('genericError')}</Alert>
  else {
    const data = menu.data ?? null
    const initial: Draft = data
      ? {
          deadlineTime: data.deadlineTime,
          closingTime: data.closingTime,
          lateOrdersEnabled: data.lateOrdersEnabled,
          tiffinLimit: data.tiffinLimit?.toString() ?? '',
          rows: data.items.map(rowFromMenuItem),
        }
      : {
          deadlineTime: settings.data!.defaultDeadlineTime,
          closingTime: settings.data!.defaultClosingTime,
          lateOrdersEnabled: true,
          tiffinLimit: '',
          rows: [],
        }
    body = (
      <MenuBuilder
        key={date}
        date={date!}
        menu={data}
        initial={initial}
        catalogue={catalogue.data!}
      />
    )
  }

  const status = menu.data?.status
  return (
    <section>
      <Link
        to="/admin/menus"
        className="text-primary mb-2 inline-flex min-h-11 items-center gap-1 font-medium"
      >
        <ArrowLeft aria-hidden className="size-4" />
        {t('admin.menus.back')}
      </Link>
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <h1 className="page-title">
          {t('admin.menus.builderTitle', { date: formatDayLong(date!) })}
        </h1>
        {status && (
          <Badge tone={status === 'PUBLISHED' ? 'success' : 'neutral'}>
            {t(`admin.menus.status.${status}`)}
          </Badge>
        )}
        {menu.data?.status === 'PUBLISHED' && (
          <Badge tone={menu.data.orderingState === 'CLOSED' ? 'neutral' : 'success'}>
            {t(`admin.menus.state.${menu.data.orderingState}`)}
          </Badge>
        )}
      </div>
      {body}
    </section>
  )
}
