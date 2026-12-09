import { useParams } from 'react-router'
import { useUpcomingMenus } from './api'
import { CartBar } from './CartBar'
import { MenuView } from './MenuView'

/** A shared menu link: /menu/2026-12-10. Works for guests. */
export function MenuPage() {
  const { date } = useParams<{ date: string }>()
  const upcoming = useUpcomingMenus()
  return (
    <>
      <MenuView date={date!} days={upcoming.data} />
      <CartBar />
    </>
  )
}
