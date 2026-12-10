import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useBlocker } from 'react-router'
import { Button } from './Button'
import { Modal } from './Modal'

/**
 * Asks before leaving a page with unsaved changes: Save (then leave) or Discard (leave without saving). Escape or a
 * tap outside keeps the person on the page. Reloading or closing the tab gets the browser's own warning.
 *
 * `onSave` resolves to true when everything saved; on false the popup closes and the page shows its errors.
 */
export function UnsavedChangesPrompt({
  when,
  onSave,
}: {
  when: boolean
  onSave: () => Promise<boolean>
}) {
  const { t } = useTranslation()
  const [saving, setSaving] = useState(false)
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      when &&
      (currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search),
  )

  useEffect(() => {
    if (!when) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [when])

  if (blocker.state !== 'blocked') return null

  const save = async () => {
    setSaving(true)
    const saved = await onSave()
    setSaving(false)
    if (saved) blocker.proceed()
    else blocker.reset()
  }

  return (
    <Modal
      title={t('unsaved.title')}
      onClose={() => blocker.reset()}
      actions={
        <>
          <Button variant="secondary" onClick={() => blocker.proceed()}>
            {t('unsaved.discard')}
          </Button>
          <Button busy={saving} onClick={() => void save()}>
            {t('unsaved.save')}
          </Button>
        </>
      }
    >
      <p>{t('unsaved.body')}</p>
    </Modal>
  )
}
