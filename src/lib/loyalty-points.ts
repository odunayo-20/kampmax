/**
 * The points an order earns, the backend"s own sum (loyalty.service earn): whole points for each ₦10,000 of the order
 * total, at the rate in the loyalty rule. They are added once the order is delivered and taken back if it is
 * cancelled or refunded. Pure.
 */
export function pointsForOrder(orderTotal: number, pointsPerTenThousand: number): number {
  if (!(orderTotal > 0) || !(pointsPerTenThousand > 0)) return 0;
  return Math.floor((orderTotal / 10000) * pointsPerTenThousand);
}

/** Said under the points line on both apps. */
export const POINTS_NOTE = "Points are added once your order is delivered.";
