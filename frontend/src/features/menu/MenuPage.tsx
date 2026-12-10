import { useNavigate, useParams } from 'react-router'
import { CartBar } from './CartBar'
import { MenuView } from './MenuView'

/** A shared menu link: /menu/2026-12-10. Works for guests; the day stepper moves between days. */
export function MenuPage() {
  const { date } = useParams<{ date: string }>()
  const navigate = useNavigate()
  return (
    <>
      <MenuView date={date!} onDateChange={(d) => navigate(`/menu/${d}`, { replace: true })} />
      <CartBar />
    </>
  )
}
