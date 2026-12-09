import type { PublicMenu } from '@/features/menu/api'

export const publicMenu: PublicMenu = {
  date: '2026-12-10',
  deadlineAt: '2026-12-10T05:00:00Z',
  closingAt: '2026-12-10T06:30:00Z',
  lateOrdersEnabled: true,
  orderingState: 'OPEN',
  standardPrices: { half: 60, full: 80 },
  soldOut: false,
  dishes: [
    { id: 'sev', kind: 'SABJI', name: 'Sev Tomato', description: null, soldOut: false },
    { id: 'mug', kind: 'DAL', name: 'Mug Dal', description: null, soldOut: false },
    { id: 'gobi', kind: 'SABJI', name: 'Pata Gobi', description: null, soldOut: true },
  ],
  bases: [
    { id: 'roti', name: 'Roti', description: null, setSize: 4, soldOut: false },
    { id: 'rice', name: 'Rice', description: null, setSize: null, soldOut: false },
  ],
  extras: [{ id: 'jamun', name: 'Gulab Jamun', description: null, price: 15, soldOut: false }],
}
