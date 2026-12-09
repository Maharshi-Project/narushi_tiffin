import type { PublicMenu } from '@/features/menu/api'

export const publicMenu: PublicMenu = {
  date: '2026-12-10',
  deadlineAt: '2026-12-10T05:00:00Z',
  closingAt: '2026-12-10T06:30:00Z',
  lateOrdersEnabled: true,
  orderingState: 'OPEN',
  standardPrices: { half: 60, full: 80 },
  confirmedByText: '11:00',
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

export const approvedCustomer = {
  id: 'c1',
  mobile: '+919876543210',
  fullName: 'Asha Patel',
  role: 'CUSTOMER',
  mustChangePassword: false,
  customer: { customerCode: 'C0007', approvalStatus: 'APPROVED', approvalNote: null },
}

export const servedAddress = {
  id: 'ad1',
  label: 'Home',
  houseNumber: 'B-402',
  buildingOrSociety: 'Shivalik Heights',
  locality: 'Satellite',
  cityArea: 'West Ahmedabad',
  pincode: '380015',
  isDefault: true,
  pincodeServed: true,
  locationCharge: 10,
}

export const order = {
  id: 'o1',
  orderNumber: '101226-001',
  menuDate: '2026-12-10',
  status: 'PLACED',
  placedAt: '2026-12-10T03:30:00Z',
  confirmedAt: null,
  deadlineAt: '2026-12-10T05:00:00Z',
  closingAt: '2026-12-10T06:30:00Z',
  addressId: 'ad1',
  address: { ...servedAddress, isDefault: undefined },
  deliveryAreaName: 'Satellite',
  locationCharge: 10,
  total: 140,
  note: null,
  tiffins: [
    {
      id: 't1',
      size: 'HALF',
      quantity: 2,
      standardPrice: 70,
      unitPrice: 70,
      priceNote: null,
      lineTotal: 140,
      pairs: [
        { dishId: 'sev', baseId: 'roti', dishName: 'Sev Tomato', baseName: 'Roti', baseSetSize: 4 },
      ],
    },
  ],
  extras: [],
  rejectionReason: null,
  cancelReason: null,
  canEdit: true,
  canCancel: true,
  canRequestChange: false,
  changeRequest: null,
}
