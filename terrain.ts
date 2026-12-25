import { Point, project, rad } from "./field";
export const bedColors = [
  "#112749",
  "#14477a",
  "#116c93",
  "#2094aa",
  "#62c7bb",
  "#e6edd3",
];
const corner = project(-70.75, 42.75),
  end = project(-70.5, 42.5);
const width = end[0] - corner[0],
  height = end[1] - corner[1];
const rgb = bedColors.map((s) =>
  [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)),
);
const ramp = [-100, -60, -30, -15, -5, 0];
export class Terrain {
  private tile = document.createElement("canvas");
  private values?: Uint8Array;
  async load() {
    const img = new Image();
    img.src = "./relief.png";
    await img.decode();
    const w = (this.tile.width = img.naturalWidth),
      h = (this.tile.height = img.naturalHeight);
    const c = this.tile.getContext("2d")!;
    c.drawImage(img, 0, 0);
    const image = c.getImageData(0, 0, w, h),
      a = image.data;
    const values = (this.values = new Uint8Array(w * h));
    for (let i = 0; i < values.length; i++)
      values[i] = a[i * 4 + 3] ? a[i * 4] : 255;
    for (let i = 0; i < values.length; i++) {
      if (values[i] === 255) continue;
      const z = Math.min(0, values[i] / 2 - 100);
      let k = 0;
      while (k < 4 && z > ramp[k + 1]) k++;
      const t = (z - ramp[k]) / (ramp[k + 1] - ramp[k]);
      const slope =
        (values[i - 1] ?? values[i]) +
        (values[i - w] ?? values[i]) -
        2 * values[i];
      const shade = 1 + Math.max(-0.22, Math.min(0.22, slope * 0.04));
      for (let j = 0; j < 3; j++)
        a[4 * i + j] = (rgb[k][j] * (1 - t) + rgb[k + 1][j] * t) * shade;
    }
    c.putImageData(image, 0, 0);
  }
  draw(c: CanvasRenderingContext2D) {
    if (this.values) c.drawImage(this.tile, ...corner, width, height);
  }
  elevation([x, y]: Point) {
    const i = Math.floor(((x - corner[0]) / width) * this.tile.width);
    const j = Math.floor(((y - corner[1]) / height) * this.tile.height);
    if (
      !this.values ||
      i < 0 ||
      i >= this.tile.width ||
      j < 0 ||
      j >= this.tile.height
    )
      return;
    const byte = this.values[j * this.tile.width + i];
    return byte === 255 ? undefined : byte / 2 - 100;
  }
}
// Sample straight rays on the local coastline mask. This measures geometry only.
// Distances are capped at 5 km. Grey sectors can still receive refracted waves.
export function exposure(path: Path2D, lon: number, lat: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1001;
  const c = canvas.getContext("2d")!;
  const [x, y] = project(lon, lat);
  const k = (40075016.69 * Math.cos(lat * rad)) / (4096 * 4096 * 10);
  c.setTransform(k, 0, 0, k, 500.5 - k * x, 500.5 - k * y);
  c.fill(path, "evenodd");
  const water = c.getImageData(0, 0, 1001, 1001).data;
  return Array.from({ length: 360 }, (_, angle) => {
    const dx = Math.sin(angle * rad),
      dy = -Math.cos(angle * rad);
    for (let r = 1; r <= 500; r++) {
      const col = Math.round(500 + dx * r),
        row = Math.round(500 + dy * r);
      if (water[4 * (1001 * row + col) + 3] < 128) return r * 10;
    }
    return 5000;
  });
}
