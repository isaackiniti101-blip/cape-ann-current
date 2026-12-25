export type Point = [number, number];
export type Row = [number, number, number, ...(number | null)[][]];
export type Event = [number, string, number];
export interface Data {
  cycle: number;
  updated: number;
  depth: number;
  x: number;
  y: number;
  w: number;
  h: number;
  dx: number;
  dy: number;
  frames: [number, (number | null)[]][];
  marine?: Row[];
  wind?: Row[];
  sun: Point[];
  [station: `${number}` | `ACT${number}`]: Event[] | undefined;
}
export const layers = [
  "Currents",
  "Waves",
  "Swell period",
  "Wind",
  "Water temp",
  "Swell",
  "Energy",
  "Seafloor",
  "Wave period",
];
export const layerOrder = [5, 2, 6, 7, 1, 8, 3, 0, 4];
export const isSwell = (l: number) => l === 5 || l === 2 || l === 6;
// Linear wave theory. Hs in feet to mean energy per unit sea area in kJ/m².
export const energy = (ft: number) =>
  (1025 * 9.81 * (ft * 0.3048) ** 2) / 16000;
export const wavelength = (seconds: number) =>
  (9.81 * seconds ** 2) / (2 * Math.PI);
export const compass = (a: number) =>
  ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(a / 45) % 8];
export const fromAngle = (s?: Sample) =>
  s && Math.hypot(s.u, s.n) > 0.001 ? bearing(-s.u, -s.n) : undefined;

export const units = ["kt", "ft", "s", "kt", "°F", "ft", "kJ/m²", "m", "s"];
export const scales = [
  [0, 0.2, 0.4, 0.6, 0.8, 1],
  [0, 3, 6, 9, 12, 15],
  [0, 4, 8, 12, 16, 20],
  [0, 7, 14, 21, 28, 35],
  [30, 40, 50, 60, 70, 80],
  [0, 3, 6, 9, 12, 15],
  [0, 2, 4, 6, 8, 10],
  [-100, -60, -30, -15, -5, 0],
  [0, 4, 8, 12, 16, 20],
];
export const palette = [
  "#182e68",
  "#1659a1",
  "#078fbb",
  "#04bcae",
  "#83d99a",
  "#ffdc78",
];
export const rad = Math.PI / 180;
export const bearing = (u: number, n: number) =>
  (Math.atan2(u, n) / rad + 360) % 360;
export const project = (x: number, y: number): Point => [
  (((x + 180) / 360) * 4096 - 1240) * 4096,
  ((1 - Math.asinh(Math.tan(y * rad)) / Math.PI) * 2048 - 1507) * 4096,
];
export const invert = (x: number, y: number): Point => [
  ((x / 4096 + 1240) * 360) / 4096 - 180,
  Math.atan(Math.sinh((1 - (y / 4096 + 1507) / 2048) * Math.PI)) / rad,
];
export type Sample = {
  value: number;
  u: number;
  n: number;
  extra?: number;
  alpha?: number;
};
export type Field = (x: number, y: number) => Sample | undefined;
export function field(d: Data, t: number, l: number): Field {
  if (l === 0) {
    const j = d.frames.findIndex(([s]) => s >= t);
    if (j < 0 || t < d.frames[0][0]) return () => undefined;
    const [end, b] = d.frames[j],
      [start, a] = d.frames[Math.max(0, j - 1)];
    const k = (t - start) / (end - start || 1);
    return (x, y) => {
      const i = (x - d.x) / d.dx,
        r = (y - d.y) / d.dy;
      if (i < 0 || r < 0 || i >= d.w - 1 || r >= d.h - 1) return;
      let u = 0,
        n = 0,
        w = 0;
      for (let h = 0; h < 4; h++) {
        const ix = Math.floor(i) + (h % 2),
          iy = Math.floor(r) + (h >> 1),
          id = 2 * (iy * d.w + ix);
        if (b[id] == null || (k < 1 && a[id] == null)) continue;
        const p = (1 - Math.abs(i - ix)) * (1 - Math.abs(r - iy));
        u += p * ((1 - k) * a[id]! + k * b[id]!);
        n += p * ((1 - k) * a[id + 1]! + k * b[id + 1]!);
        w += p;
      }
      if (w < 0.55) return;
      u /= 100 * w;
      n /= 100 * w;
      return {
        u,
        n,
        value: Math.hypot(u, n),
        alpha: Math.min(1, (w - 0.55) / 0.45),
      };
    };
  }
  const points = new Map<string, number[]>();
  for (const [x, y, start, ...series] of (l === 3 ? d.wind : d.marine) || []) {
    const i = (t - start) / 3600;
    const offset = isSwell(l) ? 4 : 0;
    const v = series[offset]?.[i],
      dir = series[offset + 1]?.[i],
      extra = series[offset + 2]?.[i];
    const value = l === 4 ? series[3]?.[i] : l === 2 || l === 8 ? extra : v;
    if (
      value == null ||
      (dir == null && l !== 4) ||
      ((l === 2 || l === 8) && !v)
    )
      continue;
    points.set(x + "," + y, [
      x,
      y,
      value,
      -Math.sin((dir || 0) * rad),
      -Math.cos((dir || 0) * rad),
      extra ?? NaN,
    ]);
  }
  const rows = [...points.values()];
  return (x, y) => {
    let w = 0,
      u = 0,
      n = 0,
      value = 0,
      extra = 0,
      min = Infinity;
    for (const row of rows) {
      const q = ((row[0] - x) * 0.736) ** 2 + (row[1] - y) ** 2;
      if (q > 0.0225) continue;
      min = Math.min(q, min);
      const p = (1 - q / 0.0225) ** 2 / (q + 1e-8);
      w += p;
      value += p * row[2];
      u += p * row[3];
      n += p * row[4];
      extra += p * row[5];
    }
    if (!w || min > 0.009) return;
    value /= w;
    return {
      value: l === 6 ? energy(value) : value,
      u: u / w,
      n: n / w,
      extra: extra / w,
      alpha: Math.min(1, (0.009 - min) / 0.002),
    };
  };
}
export const format = (s: number, opts: Intl.DateTimeFormatOptions) =>
  new Date(s * 1000).toLocaleString("en-US", {
    timeZone: "America/New_York",
    ...opts,
  });
export const clock = (s: number) =>
  format(s, { hour: "numeric", minute: "2-digit" });
export const day = (s: number) =>
  format(s, { weekday: "short", month: "short", day: "numeric" });
export function tide(events: Event[], t: number) {
  const i = events.findIndex((e) => e[0] >= t);
  if (i < 0) return;
  if (events[i][0] === t) return events[i][2];
  if (i === 0) return;
  const a = events[i - 1],
    b = events[i];
  return (
    a[2] +
    ((b[2] - a[2]) * (1 - Math.cos((Math.PI * (t - a[0])) / (b[0] - a[0])))) / 2
  );
}

// Coastal guide views always show the specified offshore grid cell.
// Do not interpolate across a headland or silently switch stations.
export function offshore(
  d: Data,
  t: number,
  [lon, lat]: Point,
  swell: boolean,
): Sample | undefined {
  const row = d.marine?.find(
    ([x, y]) => Math.abs(x - lon) < 0.001 && Math.abs(y - lat) < 0.001,
  );
  if (!row) return;
  const [, , start, ...series] = row,
    off = swell ? 4 : 0,
    i = (t - start) / 3600;
  const value = series[off]?.[i],
    dir = series[off + 1]?.[i],
    extra = series[off + 2]?.[i];
  if (value == null) return;
  return {
    value,
    u: dir == null || !value ? 0 : -Math.sin(dir * rad),
    n: dir == null || !value ? 0 : -Math.cos(dir * rad),
    extra: value ? (extra ?? undefined) : undefined,
  };
}
