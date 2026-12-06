import type { ProductOption } from "@/types";

export interface RapidoRoute {
  pickup: string | null;
  dropoff: string | null;
}

/** Deterministic pseudo-distance in km derived from the route strings (3–18 km) */
function estimateDistanceKm(pickup: string | null, dropoff: string | null): number {
  const seedStr = `${pickup ?? "mumbai"}|${dropoff ?? "mumbai"}`.toLowerCase();
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  return 3 + (hash % 16); // 3–18 km, realistic Mumbai trip range
}

const FARE_TIERS = [
  { id: "bike", label: "Rapido Bike", base: 20, perKm: 7 },
  { id: "auto", label: "Rapido Auto", base: 30, perKm: 15 },
  { id: "cab4", label: "Rapido 4-Seater Cab", base: 45, perKm: 20 },
  { id: "cab6", label: "Rapido 6-Seater Cab", base: 60, perKm: 25 },
];

/**
 * Compute realistic Mumbai Rapido fares for each vehicle tier.
 * Pickup → Dropoff is shown inside each option card.
 */
export function generateRideOptions(
  query: string,
  route: RapidoRoute
): ProductOption[] {
  const km = estimateDistanceKm(route.pickup, route.dropoff);
  const routeLabel = `${route.pickup ?? "Current location (Mumbai)"} → ${route.dropoff ?? "Destination (Mumbai)"}`;

  return FARE_TIERS.map((tier, i) => ({
    id: `${query}-ride-${tier.id}`,
    name: `${tier.label} · ${routeLabel}`,
    price: tier.base + tier.perKm * km,
    merchant: "Rapido",
    weight: `${km} km trip`,
  }));
}

export function missingDropoff(route: RapidoRoute): boolean {
  return !route.pickup || !route.dropoff;
}
