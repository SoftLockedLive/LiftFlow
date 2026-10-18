import { roundWeight } from "./loadProfiles";

// Common gym plates per unit, heaviest first. Numbers are in the display unit.
export const PLATES = {
  lbs: [45, 35, 25, 10, 5, 2.5],
  kg: [25, 20, 15, 10, 5, 2.5, 1.25],
};

// Bar options the calculator offers.
export const BARS = {
  lbs: [45, 35, 20],
  kg: [20, 15, 10],
};

// Plates for each side of the bar to reach `total`, greedily from the heaviest plate.
// status: "empty" (no weight), "under-bar" (lighter than the bar), "exact", or "remainder"
// when the plates can't make the weight exactly (`loaded` is the closest weight under it).
export function calculatePlates(total, bar, units = "lbs") {
  const plates = units === "kg" ? PLATES.kg : PLATES.lbs;
  const target = Number(total);
  const barWeight = Number(bar);
  if (!(target > 0)) return { status: "empty", bar: barWeight, perSide: [], remainder: 0, loaded: 0 };
  if (target < barWeight - 1e-9) return { status: "under-bar", bar: barWeight, perSide: [], remainder: 0, loaded: 0 };

  let side = (target - barWeight) / 2;
  const perSide = [];
  for (const plate of plates) {
    while (side >= plate - 1e-9) {
      perSide.push(plate);
      side = roundWeight(side - plate);
    }
  }
  const remainder = side > 1e-9 ? roundWeight(side * 2) : 0;
  return {
    status: remainder ? "remainder" : "exact",
    bar: barWeight,
    perSide,
    remainder,
    loaded: roundWeight(target - remainder),
  };
}
