export const regionOptions = [
  { id: "north", label: "شمال تهران" },
  { id: "east", label: "شرق تهران" },
  { id: "west", label: "غرب تهران" },
  { id: "center", label: "مرکز تهران" },
  { id: "south", label: "جنوب تهران" },
] as const;
export type Region = (typeof regionOptions)[number]["id"];
export function validCoordinate(value: unknown): value is [number, number] {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    value.every((v) => typeof v === "number" && Number.isFinite(v)) &&
    value[0] >= 35.5 &&
    value[0] <= 35.9 &&
    value[1] >= 51.05 &&
    value[1] <= 51.7
  );
}
/** Broad discovery tags, not municipal boundaries. Assigned automatically from coordinates. */
export function suggestRegions([lat, lng]: [number, number]): Region[] {
  const values: Region[] = [];
  if (lat >= 35.660 && lat <= 35.785 && lng >= 51.360 && lng <= 51.480) {
    values.push("center");
  }
  if (lat >= 35.765) values.push("north");
  if (lat <= 35.68) values.push("south");
  if (lng >= 51.46) values.push("east");
  if (lng <= 51.38) values.push("west");
  return values.length ? values : ["center"];
}
export function matchesRegions(coordinate: [number, number] | null, selected: string[]) {
  return !selected.length || (
    validCoordinate(coordinate) && suggestRegions(coordinate).some((region) => selected.includes(region))
  );
}
export function neighborhoodName(p: Record<string, unknown>) {
  const area =
    typeof p.locality === "string"
      ? p.locality.trim()
      : typeof p.district === "string"
        ? p.district.trim()
        : "";
  return /^(ناحیه|منطقه|بخش|شهرستان)/.test(area) ? "" : area;
}
export function shortAddress(p: Record<string, unknown>, mappedNeighborhood?: string) {
  const text = (key: string) =>
    typeof p[key] === "string" ? (p[key] as string).trim() : "";
  const neighborhood = mappedNeighborhood || neighborhoodName(p);
  const road =
    text("street") || (text("osm_key") === "highway" ? text("name") : "");
  const parts = ["تهران", neighborhood ? `محدوده ${neighborhood}` : "", road];
  return [...new Set(parts.filter(Boolean))].join("، ").slice(0, 110);
}
