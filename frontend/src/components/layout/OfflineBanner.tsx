import { WifiOff } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useOnline } from '@/lib/use-online'

/**
 * Shown on every screen while the phone is offline (MVP_ROADMAP Milestone 5). Pages already loaded stay readable;
 * nothing is queued to send later, so ordering and saving simply need the connection back (AGENTS.md rule 18).
 */
export function OfflineBanner() {
  const { t } = useTranslation()
  const online = useOnline()
  if (online) return null
  return (
    <div
      role="status"
      className="bg-text text-surface sticky top-0 z-50 flex items-start gap-2 px-4 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] text-sm"
    >
      <WifiOff aria-hidden className="mt-0.5 size-4 shrink-0" />
      <p>
        <strong>{t('offline.title')}</strong> {t('offline.body')}
      </p>
    </div>
  )
}
