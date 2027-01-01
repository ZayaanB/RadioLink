import type { Station, Terrain } from './terrain';

export interface Sight {
  distance: number;
  clearance: number;
  obstruction: number;
}

export const handheldHeight = 1.5;
const earthRadius = 6_371_000;
const radians = Math.PI / 180;

function distanceBetween(a: Station, b: Station) {
  const latitude = (b.latitude - a.latitude) * radians;
  const longitude = (b.longitude - a.longitude) * radians;
  const haversine = Math.sin(latitude / 2) ** 2 +
    Math.cos(a.latitude * radians) * Math.cos(b.latitude * radians) * Math.sin(longitude / 2) ** 2;
  return 2 * earthRadius * Math.asin(Math.sqrt(haversine));
}

export function lineOfSight(grid: Terrain, heights: Uint16Array, from: Station, to: Station): Sight {
  const { width, height, west, east, north, south } = grid;
  // Geographic bounds describe the outer edges. Elevations are at cell centres.
  const pixel = (site: Station) => ({
    x: Math.max(0, Math.min(width - 1, (site.longitude - west) / (east - west) * width - 0.5)),
    y: Math.max(0, Math.min(height - 1, (north - site.latitude) / (north - south) * height - 0.5)),
  });
  function elevation(x: number, y: number) {
    const col = Math.floor(x);
    const row = Math.floor(y);
    const right = Math.min(col + 1, width - 1);
    const bottom = Math.min(row + 1, height - 1);
    const top = heights[row * width + col] * (1 - (x - col)) + heights[row * width + right] * (x - col);
    const base = heights[bottom * width + col] * (1 - (x - col)) + heights[bottom * width + right] * (x - col);
    return top * (1 - (y - row)) + base * (y - row);
  }

  const a = pixel(from);
  const b = pixel(to);
  const start = elevation(a.x, a.y) + (from.antennaHeight ?? handheldHeight);
  const end = elevation(b.x, b.y) + (to.antennaHeight ?? handheldHeight);
  const distance = distanceBetween(from, to);
  const steps = Math.max(2, Math.ceil(2 * Math.hypot(b.x - a.x, b.y - a.y)));
  let clearance = Infinity;
  let obstruction = 0;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ground = elevation(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
    // Approximate the Earth's bulge above the straight chord between the sites.
    const bulge = distance ** 2 * t * (1 - t) / (2 * earthRadius);
    const gap = start + (end - start) * t - ground - bulge;
    if (gap < clearance) {
      clearance = gap;
      obstruction = distance * t;
    }
  }
  return { distance, clearance, obstruction };
}
