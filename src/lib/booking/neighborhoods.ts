import boundaries from "./data/tehran-neighborhoods.json" with { type: "json" };
import { shortAddress, validCoordinate } from "./location.ts";


// Data stays on the server: map selection only sends latitude/longitude.
type Position = number[];
type Ring = Position[];
type Polygon = Ring[];
function inRing([x, y]: Position, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[j], [bx, by] = ring[i];
    const cross = (x - ax) * (by - ay) - (y - ay) * (bx - ax);
    // Include a point exactly on the boundary; skip duplicate vertices.
    if ((ax !== bx || ay !== by) && Math.abs(cross) < 1e-12 &&
        x >= Math.min(ax, bx) && x <= Math.max(ax, bx) &&
        y >= Math.min(ay, by) && y <= Math.max(ay, by)) return true;
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax)
      inside = !inside;
  }
  return inside;
}
export function containsPolygon(point: Position, polygon: Polygon): boolean {
  return Boolean(polygon.length && inRing(point, polygon[0]) &&
    !polygon.slice(1).some(hole => inRing(point, hole)));
}
const areas = boundaries.map(area => {
  const points = area.polygons.flat(2);
  return { ...area, bounds: [
    Math.min(...points.map(p => p[0])), Math.min(...points.map(p => p[1])),
    Math.max(...points.map(p => p[0])), Math.max(...points.map(p => p[1])),
  ] };
});
export function neighborhoodAt([lat, lng]: [number, number]): string | undefined {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return undefined;
  const contained = areas.find(area => {
    const [west, south, east, north] = area.bounds;
    return lng >= west && lng <= east && lat >= south && lat <= north &&
      area.polygons.some(polygon => containsPolygon([lng, lat], polygon));
  });
  if (contained) return contained.name;
  // Street centerlines may fall in a narrow gap between neighborhood polygons.
  // Only bridge gaps within 20 m; never assign the nearest neighborhood citywide.
  const scaleX = 111320 * Math.cos(lat * Math.PI / 180);
  let nearest: string | undefined, distance = 20;
  for (const area of areas) {
    const [west, south, east, north] = area.bounds;
    if (lng < west - 20 / scaleX || lng > east + 20 / scaleX ||
        lat < south - 20 / 111320 || lat > north + 20 / 111320) continue;
    for (const polygon of area.polygons) {
      const ring = polygon[0];
      for (let i = 1; i < ring.length; i++) {
        const ax = (ring[i - 1][0] - lng) * scaleX;
        const ay = (ring[i - 1][1] - lat) * 111320;
        const dx = (ring[i][0] - ring[i - 1][0]) * scaleX;
        const dy = (ring[i][1] - ring[i - 1][1]) * 111320;
        const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
        const d = Math.hypot(ax + t * dx, ay + t * dy);
        if (d < distance) { distance = d; nearest = area.name; }
      }
    }
  }
  return nearest;
}

export function tehranNeighborhoodLabel(coordinate: unknown): string {
  return shortAddress({}, validCoordinate(coordinate) ? neighborhoodAt(coordinate) : undefined);
}
