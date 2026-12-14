import { describe, expect, it } from 'vitest';

import {
  canRequestSplit, distanceText, feeChangeText, liveCount, moveLabel, priceChanged, sellerMoves, shipmentTitle, splitAwaitingBuyer, splitPlan, statusLabel, koboText,
} from '../delivery';

it('kobo reads as naira, and nothing as free', () => {
  expect(koboText(150000)).toBe('₦1,500');
  expect(koboText(0)).toBe('Free');
});

it('pickup has its own words, delivery keeps the shared ones', () => {
  expect(statusLabel('self_pickup', 'READY')).toBe('Ready for pickup');
  expect(statusLabel('self_pickup', 'DELIVERED')).toBe('Collected');
  expect(statusLabel('vendor_managed', 'READY')).toBe('Ready to go out');
  expect(statusLabel('vendor_managed', 'IN_TRANSIT')).toBe('On the way');
});

it('a split order names its parts, an ordinary one does not', () => {
  expect(shipmentTitle({ sequence: 2, method: 'vendor_managed' }, 3)).toBe('Shipment 2 of 3');
  expect(shipmentTitle({ sequence: 1, method: 'vendor_managed' }, 1)).toBe('Delivery');
  expect(shipmentTitle({ sequence: 1, method: 'self_pickup' }, 1)).toBe('Pickup');
  expect(liveCount([{ status: 'PENDING' }, { status: 'CANCELLED' }, { status: 'READY' }])).toBe(2);
});

it('distance shows one decimal and says when it is estimated', () => {
  expect(distanceText(2.3, true)).toBe('2.3 km (estimated)');
  expect(distanceText(2.0, false)).toBe('2.0 km');
  expect(distanceText(null, true)).toBe('');
});

it('the seller sees a button for each forward move of a split order but never cancel', () => {
  expect(sellerMoves({ status: 'READY', actions: ['IN_TRANSIT', 'CANCELLED'] }, 2)).toEqual(['IN_TRANSIT']);
});

it('a single shipment only adds the failure path to the order buttons', () => {
  expect(sellerMoves({ status: 'IN_TRANSIT', actions: ['DELIVERED', 'FAILED'] }, 1)).toEqual(['FAILED']);
  expect(sellerMoves({ status: 'FAILED', actions: ['READY', 'CANCELLED'] }, 1)).toEqual(['READY']);
  expect(sellerMoves({ status: 'PENDING', actions: ['PREPARING', 'CANCELLED'] }, 1)).toEqual([]);
});

it('the buttons are worded for what they do', () => {
  expect(moveLabel('FAILED', 'READY')).toBe('Try again');
  expect(moveLabel('PREPARING', 'READY')).toBe('Mark ready');
});

it('a seller can ask to split only a single seller-run delivery that has not gone out', () => {
  const one = (method: 'vendor_managed' | 'self_pickup', status: 'PENDING' | 'IN_TRANSIT') => [{ method, status, items: [] }];
  expect(canRequestSplit(one('vendor_managed', 'PENDING'))).toBe(true);
  expect(canRequestSplit(one('self_pickup', 'PENDING'))).toBe(false);
  expect(canRequestSplit(one('vendor_managed', 'IN_TRANSIT'))).toBe(false);
  expect(canRequestSplit([...one('vendor_managed', 'PENDING'), ...one('vendor_managed', 'PENDING')])).toBe(false);
});

it('a split plan needs something left in shipment 1 and something moved to shipment 2', () => {
  expect(splitPlan(['a', 'b', 'c'], ['c'])).toEqual({ shipments: [{ orderItemIds: ['a', 'b'] }, { orderItemIds: ['c'] }] });
  expect(splitPlan(['a', 'b'], [])).toBe(null);
  expect(splitPlan(['a', 'b'], ['a', 'b'])).toBe(null);
});

it('only an approved split that needs the buyer is put to the buyer', () => {
  const s = (status: 'REQUESTED' | 'APPROVED', studentApproval: 'REQUIRED' | 'NOT_REQUIRED') => ({ id: status, status, studentApproval, extraFeeKobo: 50000, reason: 'x', note: null });
  expect(splitAwaitingBuyer([s('REQUESTED', 'REQUIRED'), s('APPROVED', 'NOT_REQUIRED')])).toBe(undefined);
  expect(splitAwaitingBuyer([s('APPROVED', 'REQUIRED')])?.id).toBe('APPROVED');
});

it('a fee rise is put in naira', () => {
  expect(feeChangeText({ currentFeeKobo: 100000, newFeeKobo: 150000 })).toMatch(/₦1,000 to ₦1,500/);
});

it('checkout is reviewed before paying only when the server priced it differently', () => {
  expect(priceChanged(5500, [{ totalAmount: 3000 }, { totalAmount: 2500 }])).toBe(false);
  expect(priceChanged(5500, [{ totalAmount: 3000 }, { totalAmount: 2600 }])).toBe(true);
});
