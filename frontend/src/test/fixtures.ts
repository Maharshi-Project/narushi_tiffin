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
    { id: 'roti', kind: 'BREAD', name: 'Roti', description: null, setSize: 4, soldOut: false },
    { id: 'rice', kind: 'RICE', name: 'Rice', description: null, setSize: null, soldOut: false },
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
  deliveredAt: null,
  billId: null,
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

export const contact = {
  id: 'c1',
  customerCode: 'C0007',
  fullName: 'Asha Patel',
  mobile: '+919876543210',
}

export const billSummary = {
  id: 'b1',
  billNumber: 'W50-2026-C0007',
  weekStart: '2026-12-07',
  weekEnd: '2026-12-12',
  status: 'FINALISED',
  ordersTotal: 210,
  adjustmentsTotal: -20,
  total: 190,
  paid: 100,
  balance: 90,
  settlement: 'PARTIALLY_PAID',
  finalisedAt: '2026-12-13T05:00:00Z',
}

export const billDetail = {
  bill: billSummary,
  orders: [
    {
      orderId: 'o1',
      orderNumber: '081226-004',
      menuDate: '2026-12-08',
      status: 'DELIVERED',
      half: 2,
      full: 0,
      extras: 0,
      total: 140,
    },
    {
      orderId: 'o2',
      orderNumber: '091226-002',
      menuDate: '2026-12-09',
      status: 'DELIVERED',
      half: 1,
      full: 0,
      extras: 0,
      total: 70,
    },
  ],
  adjustments: [
    {
      id: 'a1',
      kind: 'MANUAL',
      amount: -20,
      reason: 'Late delivery on Tuesday',
      createdAt: '2026-12-13T05:00:00Z',
    },
  ],
  payments: [
    {
      paymentId: 'p1',
      paidOn: '2026-12-13',
      method: 'UPI',
      reference: 'UTR1',
      amount: 100,
      paymentAmount: 100,
    },
  ],
  customer: null,
  waitingOrders: 0,
  finaliseBlock: null,
}

export const paymentInfo = {
  enabled: true,
  displayName: 'Narushi Tiffin',
  upiId: 'narushi@okbank',
  hasQr: true,
  qrVersion: 'abcd1234',
  whatsappNumber: '+919800000000',
}
