export const fields = {
  name: 'Station name', address: 'Address and landmark', campus: 'Campus', hours: 'Days and opening hours',
  phone: 'Business phone', instructions: 'Collection instructions', pin: 'Map pin (latitude, longitude)',
};
export const reviewLabels = { pending: 'Pending approval', corrections: 'Changes requested', rejected: 'Rejected', approved: 'Approved', suspended: 'Suspended' };
export type Station = { review?: keyof typeof reviewLabels; revision?: string; reason?: string; official?: boolean; id: string; active: boolean; name: string; address: string } & Partial<Record<keyof typeof fields, string>>;
export const stationKeys = Object.keys(fields) as (keyof typeof fields)[];
export const stationText = (s: Station) => [s.address, s.campus, s.hours, s.phone, s.instructions, s.pin].filter(Boolean).join(' - ');
export const newStation = (): Station => ({ id: Date.now().toString(36) + Math.random().toString(36).slice(2), active: true, name: '', address: '' });
export const modes = { off: 'Off', selected: 'Selected products', all: 'All eligible products' };
export const rules = { inherit: 'Use store default', both: 'Pickup and door delivery', pickup: 'Pickup only', door: 'Door delivery only', off: 'Advance payment only' };
export function toggleStation(ids: string[], id: string) {
  return ids.includes(id) ? ids.filter((key) => key !== id) : [...ids, id];
}

export interface Fulfillment {
  handoverMode?: string;
  stations?: Station[];
}
export interface OfferRules {
  stations?: Station[];
  handoverPickup?: boolean;
  handoverDoor?: boolean;
  pickupBlockedItems?: string[];
  doorBlockedItems?: string[];
}
export function restriction(offer: OfferRules | undefined, door: boolean, seller: string) {
  if (door ? offer?.handoverDoor : offer?.handoverPickup) return '';
  const items = door ? offer?.doorBlockedItems : offer?.pickupBlockedItems;
  return (items?.length ? items.join(', ') : seller) + ' requires advance payment for this delivery method.';
}

export const canCollect = (s: Station) => s.active && s.review === 'approved';
export const lockedStation = (s: Station) => !!s.official || s.review === 'suspended';
export function stationPayload(s: Station) {
  const { id, active, name, address, campus, hours, instructions, phone, pin, revision } = s;
  return { id, active, name, address, campus, hours, instructions, phone, pin, revision };
}
export function stationStatus(s: Station) {
  return (s.official ? 'Kampmax - ' : '') + (s.revision ? reviewLabels[s.review ?? 'pending'] : 'Submit for review');
}
