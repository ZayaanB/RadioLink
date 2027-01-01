import type { Link } from './routing';

export interface Terrain {
  width: number;
  height: number;
  west: number;
  east: number;
  north: number;
  south: number;
  samples: string;
  encoding: string;
}

export interface Station {
  id: string;
  latitude: number;
  longitude: number;
  antennaHeight?: number;
}

function drawRelief(canvas: HTMLCanvasElement, grid: Terrain, heights: Uint16Array) {
  const { width, height, north, south, west, east } = grid;
  const latitude = (north + south) * Math.PI / 360;
  const dx = (east - west) * 111320 * Math.cos(latitude) / width;
  const dy = (north - south) * 111320 / height;
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d')!;
  const pixels = context.createImageData(width, height);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const elevation = heights[i];
      const left = x ? heights[i - 1] : elevation;
      const above = y ? heights[i - width] : elevation;
      const right = x + 1 < width ? heights[i + 1] : elevation;
      const below = y + 1 < height ? heights[i + width] : elevation;
      // Surface gradients in metres per metre. Illuminate from the northwest.
      const eastSlope = 1.3 * (right - left) / (2 * dx);
      const southSlope = 1.3 * (below - above) / (2 * dy);
      const light = Math.max(0, (0.616 + 0.557 * (southSlope - eastSlope)) /
        Math.hypot(1, eastSlope, southSlope));
      const high = Math.max(0, Math.min(1, (elevation - 1900) / 1300));
      const shade = light ** 2 * (0.42 + 0.58 * high);
      const band = Math.floor(elevation / 100);
      const contour = elevation < 2100 &&
        (band !== Math.floor(left / 100) || band !== Math.floor(above / 100));
      const fade = contour ? 0.5 : 1;
      pixels.data[i * 4] = (8 - 2 * high + shade * 211) * fade + (contour ? 24 : 0);
      pixels.data[i * 4 + 1] = (32 - 17 * high + shade * 218) * fade + (contour ? 68 : 0);
      pixels.data[i * 4 + 2] = (16 - 5 * high + shade * 212) * fade + (contour ? 21 : 0);
      pixels.data[i * 4 + 3] = 255;
    }
  }
  context.putImageData(pixels, 0, 0);
}

async function loadData(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Map data unavailable');
  return response;
}

export async function loadTerrain(canvas: HTMLCanvasElement) {
  const [metadata, scenario] = await Promise.all([
    loadData('data/terrain.json'), loadData('data/sector.json'),
  ]);
  const grid: Terrain = await metadata.json();
  const { stations, links }: { stations: Station[]; links: Link[] } = await scenario.json();
  const bytes = await (await loadData('data/' + grid.samples)).arrayBuffer();
  if (grid.encoding !== 'uint16-le-metres' || bytes.byteLength !== grid.width * grid.height * 2) {
    throw new Error('Invalid elevation data');
  }
  const heights = new Uint16Array(bytes);
  drawRelief(canvas, grid, heights);
  return { grid, heights, stations, links };
}
