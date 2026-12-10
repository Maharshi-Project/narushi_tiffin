import { zodResolver } from '@hookform/resolvers/zod'
import { Plus, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ChoiceButton } from '@/components/ui/ChoiceButton'
import { PageHeader } from '@/components/ui/PageHeader'
import { Switch } from '@/components/ui/Switch'
import { TextField } from '@/components/ui/TextField'
import { applyServerFieldErrors } from '@/lib/form-errors'
import { moneyText, requiredText, toNumberOrNull } from '@/lib/form-fields'
import { formatMoney } from '@/lib/format'
import { useErrorText } from '@/lib/use-error-text'
import {
  type CatalogueInput,
  type CatalogueItem,
  type ItemKind,
  itemKinds,
  useCatalogue,
  useCreateCatalogueItem,
  useUpdateCatalogueItem,
} from './api'

const schema = z
  .object({
    kind: z.enum(['SABJI', 'DAL', 'BREAD', 'RICE', 'EXTRA']),
    name: requiredText(80),
    description: z.string().trim().max(300),
    setSize: z
      .string()
      .trim()
      .refine(
        (v) => v === '' || (/^\d{1,2}$/.test(v) && +v >= 1 && +v <= 50),
        'validation.setSize',
      ),
    price: moneyText,
  })
  .refine((v) => v.kind !== 'EXTRA' || v.price !== '', {
    message: 'validation.priceRequired',
    path: ['price'],
  })
type Values = z.infer<typeof schema>

function toInput(values: Values, active: boolean): CatalogueInput {
  return {
    kind: values.kind,
    name: values.name,
    description: values.description || null,
    setSize: values.kind === 'BREAD' ? toNumberOrNull(values.setSize) : null,
    price: values.kind === 'EXTRA' ? toNumberOrNull(values.price) : null,
    active,
  }
}

function ItemForm({ item, onDone }: { item?: CatalogueItem; onDone: () => void }) {
  const { t } = useTranslation()
  const errorText = useErrorText()
  const create = useCreateCatalogueItem()
  const update = useUpdateCatalogueItem()
  const { register, handleSubmit, formState, setError, control, setValue } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      kind: item?.kind ?? 'SABJI',
      name: item?.name ?? '',
      description: item?.description ?? '',
      setSize: item?.setSize?.toString() ?? '',
      price: item?.price?.toString() ?? '',
    },
  })
  const kind = useWatch({ control, name: 'kind' })
  const onSubmit = handleSubmit((values) => {
    const options = {
      onSuccess: onDone,
      onError: (e: unknown) => applyServerFieldErrors(e, setError),
    }
    if (item) update.mutate({ id: item.id, input: toInput(values, item.active) }, options)
    else create.mutate(toInput(values, true), options)
  })
  const failed = (create.error ?? update.error) && !formState.errors.name

  return (
    <Card>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {!item && (
          <div role="group" aria-label={t('admin.catalogue.kind')} className="space-y-1">
            <p className="font-medium">{t('admin.catalogue.kind')}</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {itemKinds.map((k) => (
                <ChoiceButton key={k} selected={kind === k} onClick={() => setValue('kind', k)}>
                  {t(`admin.catalogue.kinds.${k}`)}
                </ChoiceButton>
              ))}
            </div>
          </div>
        )}
        <TextField
          label={t('admin.catalogue.name')}
          error={errorText(formState.errors.name)}
          {...register('name')}
        />
        <TextField
          label={t('admin.catalogue.description')}
          error={errorText(formState.errors.description)}
          {...register('description')}
        />
        {kind === 'BREAD' && (
          <TextField
            label={t('admin.catalogue.setSize')}
            hint={t('admin.catalogue.setSizeHint')}
            inputMode="numeric"
            error={errorText(formState.errors.setSize)}
            {...register('setSize')}
          />
        )}
        {kind === 'EXTRA' && (
          <TextField
            label={t('admin.catalogue.price')}
            inputMode="decimal"
            error={errorText(formState.errors.price)}
            {...register('price')}
          />
        )}
        {failed && Object.keys(formState.errors).length === 0 && (
          <Alert tone="error">{t('genericError')}</Alert>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" busy={create.isPending || update.isPending}>
            {t('admin.catalogue.save')}
          </Button>
          <Button type="button" variant="secondary" onClick={onDone}>
            {t('admin.catalogue.cancel')}
          </Button>
        </div>
      </form>
    </Card>
  )
}

function ItemCard({ item, onEdit }: { item: CatalogueItem; onEdit: () => void }) {
  const { t } = useTranslation()
  const update = useUpdateCatalogueItem()
  const toggle = () =>
    update.mutate({
      id: item.id,
      input: {
        kind: item.kind,
        name: item.name,
        description: item.description,
        setSize: item.setSize,
        price: item.price,
        active: !item.active,
      },
    })
  return (
    <Card className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 space-y-1">
        <p className="font-semibold">{item.name}</p>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Badge>{t(`admin.catalogue.kinds.${item.kind}`)}</Badge>
          {item.setSize && (
            <span className="text-muted">
              {t('admin.catalogue.pieces', { count: item.setSize })}
            </span>
          )}
          {item.price != null && <span className="text-muted">{formatMoney(item.price)}</span>}
          {!item.active && <Badge tone="warning">{t('admin.catalogue.off')}</Badge>}
        </div>
        {item.description && <p className="text-muted text-sm">{item.description}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={onEdit}>
          {t('admin.catalogue.edit')}
        </Button>
        <Button
          variant={item.active ? 'danger' : 'secondary'}
          busy={update.isPending}
          onClick={toggle}
        >
          {item.active ? t('admin.catalogue.switchOff') : t('admin.catalogue.switchOn')}
        </Button>
      </div>
    </Card>
  )
}

export function AdminCataloguePage() {
  const { t } = useTranslation()
  const catalogue = useCatalogue()
  const [kind, setKind] = useState<ItemKind | null>(null)
  const [query, setQuery] = useState('')
  const [showOff, setShowOff] = useState(false)
  const [editing, setEditing] = useState<string | 'new' | null>(null)

  const items = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (catalogue.data ?? []).filter(
      (i) =>
        (!kind || i.kind === kind) &&
        (showOff || i.active) &&
        (!q || i.name.toLowerCase().includes(q)),
    )
  }, [catalogue.data, kind, query, showOff])

  return (
    <section>
      <PageHeader
        title={t('admin.catalogue.title')}
        intro={t('admin.catalogue.intro')}
        action={
          editing !== 'new' && (
            <Button onClick={() => setEditing('new')}>
              <Plus aria-hidden className="size-4" />
              {t('admin.catalogue.add')}
            </Button>
          )
        }
      />
      {editing === 'new' && (
        <div className="mb-6">
          <ItemForm onDone={() => setEditing(null)} />
        </div>
      )}
      <div className="mb-4 space-y-3">
        <div className="relative">
          <Search
            aria-hidden
            className="text-muted pointer-events-none absolute top-3 left-3 size-5"
          />
          <input
            type="search"
            aria-label={t('admin.catalogue.search')}
            placeholder={t('admin.catalogue.search')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="border-border bg-surface min-h-11 w-full rounded-xl border pr-3 pl-10"
          />
        </div>
        <div
          role="group"
          aria-label={t('admin.catalogue.kind')}
          className="grid grid-cols-3 gap-2 sm:grid-cols-5"
        >
          <ChoiceButton
            selected={kind === null}
            onClick={() => setKind(null)}
            className="text-center"
          >
            {t('admin.catalogue.all')}
          </ChoiceButton>
          {itemKinds.map((k) => (
            <ChoiceButton
              key={k}
              selected={kind === k}
              onClick={() => setKind(k)}
              className="text-center"
            >
              {t(`admin.catalogue.kinds.${k}`)}
            </ChoiceButton>
          ))}
        </div>
        <Switch
          checked={showOff}
          onChange={setShowOff}
          label={t('admin.catalogue.showOff')}
          onText={t('admin.catalogue.showingOff')}
          offText={t('admin.catalogue.hidingOff')}
        />
      </div>
      {catalogue.isPending && <p className="text-muted">{t('loading')}</p>}
      {catalogue.isError && <Alert tone="error">{t('genericError')}</Alert>}
      {catalogue.data && items.length === 0 && (
        <p className="text-muted">{t('admin.catalogue.empty')}</p>
      )}
      <div className="space-y-3">
        {items.map((item) =>
          editing === item.id ? (
            <ItemForm key={item.id} item={item} onDone={() => setEditing(null)} />
          ) : (
            <ItemCard key={item.id} item={item} onEdit={() => setEditing(item.id)} />
          ),
        )}
      </div>
    </section>
  )
}
