import { zoom, zoomIdentity, ZoomTransform } from "d3-zoom";
import { select } from "d3-selection";
import { Data, field, Point, project, invert, scales, palette } from "./field";
export type Place = [string, number, number];
export const places: Place[] = [
  ["Annisquam River", -70.681, 42.654],
  ["Goose Cove", -70.662, 42.647],
  ["Blynman Canal", -70.6734, 42.6104],
  ["Gloucester Harbor", -70.662, 42.598],
  ["Rockport Harbor", -70.608, 42.66],
  ["Thacher Island", -70.567, 42.639],
  ["Halibut Point", -70.633, 42.697],
];
const labels: [string, number, number, number, number?][] = [
  ["Gloucester", -70.661, 42.618, 18],
  ["Rockport", -70.618, 42.656, 16],
  ["Essex", -70.783, 42.633, 15],
  ["Manchester-by-the-Sea", -70.768, 42.577, 13],
  ["Annisquam", -70.677, 42.66, 12],
  ["Lanesville", -70.646, 42.679, 12],
  ["Magnolia", -70.714, 42.576, 12],
  ["East Gloucester", -70.636, 42.609, 12, 0.21],
  ["Pigeon Cove", -70.626, 42.673, 12, 0.2],
  ["West Gloucester", -70.724, 42.622, 12, 0.17],
  ["Ipswich", -70.84, 42.68, 15],
  ["Beverly", -70.88, 42.554, 15],
  ["Salem", -70.895, 42.52, 16],
  ["Halibut Point", -70.633, 42.697, 0],
  ["Thacher Island", -70.567, 42.639, 0],
  ["Eastern Point", -70.664, 42.58, 0],
  ["Straitsmouth I.", -70.588, 42.666, 0, 0.17],
  ["G U L F   O F   M A I N E", -70.494, 42.675, -1],
  ["I P S W I C H   B A Y", -70.728, 42.702, -1],
  ["M A S S A C H U S E T T S   B A Y", -70.64, 42.533, -1],
  ["Gloucester Harbor", -70.662, 42.599, -2, 0.15],
  ["Sandy Bay", -70.601, 42.677, -2, 0.16],
  ["Good Harbor Beach", -70.627, 42.625, 0, 0.24],
  ["Goose Cove", -70.662, 42.647, 0, 0.24],
];
const texture = document.createElement("canvas"),
  tc = texture.getContext("2d")!;
const N = 384;
texture.width = texture.height = N;
const colors = palette.map((c) =>
  [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)),
);
const lut = Array.from({ length: 501 }, (_, i) => {
  const a = Math.min(4, Math.floor(i / 100)),
    b = i / 100 - a;
  return colors[a].map((v, j) => v * (1 - b) + colors[a + 1][j] * b);
});
export class Chart {
  paths: Record<string, Path2D> = {};
  base = document.createElement("canvas");
  ctx = this.base.getContext("2d")!;
  flow = document.createElement("canvas");
  fc = this.flow.getContext("2d")!;
  hit = document.createElement("canvas").getContext("2d")!;
  view = zoomIdentity;
  zoom = zoom<HTMLDivElement, unknown>();
  vectors = new Float32Array(N * N * 2);
  particles: number[][] = [];
  w = 0;
  h = 0;
  scale = 1;
  raf = 0;
  last = 0;
  layer = 0;
  moving = true;
  selected?: Place;
  saved: Place[] = [];
  resize = new ResizeObserver(() => this.fit());
  renderId = 0;
  constructor(
    public node: HTMLDivElement,
    public pick: (p?: Place) => void,
    public ready: () => void,
  ) {
    node.append(this.base, this.flow);
    this.zoom
      .on("zoom", (e) => {
        this.view = e.transform;
        this.queue();
      })
      .touchable(() => true);
    select(node)
      .call(this.zoom)
      .on("click", (e) => {
        const [x, y] = this.view.invert([e.clientX, e.clientY]);
        const known = [...this.saved, ...places].find(([, a, b]) => {
          const [i, j] = project(a, b);
          return Math.hypot(i - x, j - y) * this.view.k < 14;
        });
        if (known) {
          this.pick(known);
          if (this.w < 680) this.reveal(known);
        } else if (this.contains("sea", [x, y])) {
          const pt: Place = ["Map point", ...invert(x, y)];
          this.pick(pt);
          if (this.w < 680) this.reveal(pt);
        } else this.pick();
      });
    this.resize.observe(node);
    fetch("./chart.json")
      .then((r) => r.json())
      .then((obj) => {
        for (const k in obj) this.paths[k] = new Path2D(obj[k]);
        this.ready();
        this.queue();
      })
      .catch(() => {
        node.dataset.error = "Chart unavailable · Reload when online";
      });
    this.animate(0);
  }
  destroy() {
    this.resize.disconnect();
    cancelAnimationFrame(this.raf);
    cancelAnimationFrame(this.renderId);
    this.node.replaceChildren();
  }
  contains(k: string, p: Point) {
    return (
      !!this.paths[k] && this.hit.isPointInPath(this.paths[k], ...p, "evenodd")
    );
  }
  fit() {
    this.w = this.node.clientWidth;
    this.h = this.node.clientHeight;
    this.scale = Math.min(2, devicePixelRatio);
    for (const c of [this.base, this.flow]) {
      c.width = this.w * this.scale;
      c.height = this.h * this.scale;
    }
    this.home();
  }
  home() {
    const { w, h } = this,
      small = w < 680;
    const k = Math.min(
      w / (small ? 8200 : 13500),
      h / (h < 500 ? 11000 : 10500),
    );
    this.zoom.scaleExtent([Math.max(w, h) / 32500, 1.4]).translateExtent([
      [0, 0],
      [32768, 32768],
    ]);
    this.go(project(small ? -70.643 : -70.647, 42.637), k, h * 0.45);
  }
  go([x, y]: Point, k: number, cy: number) {
    const t = zoomIdentity.translate(this.w / 2 - k * x, cy - k * y).scale(k);
    this.zoom.transform(
      select(this.node),
      this.zoom.constrain()(
        t,
        [
          [0, 0],
          [this.w, this.h],
        ],
        this.zoom.translateExtent(),
      ),
    );
  }
  reveal([, x, y]: Place) {
    this.go(project(x, y), this.view.k, this.h * 0.24);
  }
  focus([, x, y]: Place) {
    this.go(
      project(x, y),
      Math.max(0.17, this.view.k),
      this.w < 680 ? this.h * 0.24 : this.h * 0.39,
    );
  }
  change(factor: number) {
    this.zoom.scaleBy(select(this.node), factor);
  }
  queue() {
    if (!this.renderId)
      this.renderId = requestAnimationFrame(() => {
        this.renderId = 0;
        this.draw();
      });
  }
  update(d: Data | undefined, t: number, l: number) {
    this.layer = l;
    this.vectors.fill(0);
    const image = tc.createImageData(N, N),
      pixels = image.data;
    if (d) {
      const sample = field(d, t, l),
        min = scales[l][0],
        range = scales[l][5] - min;
      const xs = Array.from(
        { length: N },
        (_, x) => invert(((x + 0.5) * 32768) / N, 0)[0],
      );
      for (let y = 0; y < N; y++) {
        const lat = invert(0, ((y + 0.5) * 32768) / N)[1];
        for (let x = 0; x < N; x++) {
          const s = sample(xs[x], lat);
          if (!s) continue;
          const j = y * N + x,
            c =
              lut[
                Math.max(
                  0,
                  Math.min(500, Math.round(((s.value - min) * 500) / range)),
                )
              ];
          pixels[4 * j] = c[0];
          pixels[4 * j + 1] = c[1];
          pixels[4 * j + 2] = c[2];
          pixels[4 * j + 3] = 255 * (s.alpha ?? 1);
          const factor =
            l === 3 ? s.value / 25 : l === 4 ? 0 : l === 0 ? 1 : 0.46;
          this.vectors[2 * j] = s.u * factor;
          this.vectors[2 * j + 1] = -s.n * factor;
        }
      }
    }
    tc.putImageData(image, 0, 0);
    this.queue();
  }
  mask(c: CanvasRenderingContext2D) {
    c.clip(this.paths.sea, "evenodd");
    c.clip(this.paths[this.layer === 0 ? "regional" : "offshore"], "evenodd");
  }
  transform(c: CanvasRenderingContext2D) {
    const { k, x, y } = this.view,
      r = this.scale;
    c.setTransform(r * k, 0, 0, r * k, r * x, r * y);
  }
  draw() {
    if (!this.paths.sea) return;
    const c = this.ctx,
      { w, h, view: v, scale: r, paths: p } = this;
    this.transform(c);
    c.fillStyle = "#e8e6d8";
    c.fillRect(-10, -10, 32800, 32800);
    for (const [k, color] of [
      ["marsh", "#d8decb"],
      ["forest", "#c4d4bf"],
      ["water", "#95b9c4"],
    ]) {
      c.fillStyle = color;
      c.fill(p[k]);
    }
    for (const k of ["road", "main"]) {
      c.strokeStyle = k === "main" ? "#fffdf4" : "#fffef4aa";
      c.lineWidth = (k === "main" ? 1.8 : 0.8) / v.k;
      c.stroke(p[k]);
    }
    c.fillStyle = "#275571";
    c.fill(p.sea, "evenodd");
    c.save();
    this.mask(c);
    c.drawImage(texture, 0, 0, 32768, 32768);
    c.restore();
    c.lineWidth = 0.9 / v.k;
    c.strokeStyle = "#f6f1d5bf";
    c.stroke(p.sea);
    c.setTransform(r, 0, 0, r, 0, 0);
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineJoin = "round";
    const boxes: number[][] = [];
    for (const [name, lon, lat, size, min] of labels) {
      if (v.k < (min || 0)) continue;
      const [px, y] = v.apply(project(lon, lat)),
        water = size <= 0;
      const sy = size === 0 ? y - 16 : y;
      c.font =
        size === -1
          ? "italic 14px Georgia"
          : size === -2
            ? "italic 13px Georgia"
            : (size >= 15 ? "bold " : "600 ") + (size || 12) + "px Arial";
      const width = c.measureText(name).width / 2 + 4;
      if (px < 0 || px > w || sy < 10 || sy > h - (w < 680 ? 165 : 117))
        continue;
      if (
        size < 0 &&
        (px < width || px > w - width || (px > w - width - 80 && sy < 300))
      )
        continue;
      const x = Math.min(w - width, Math.max(width, px));
      if (
        boxes.some(
          ([a, b, z]) => Math.abs(a - x) < width + z && Math.abs(b - sy) < 19,
        )
      )
        continue;
      boxes.push([x, sy, width]);
      c.lineWidth = water ? 3 : 3.5;
      c.strokeStyle = water ? "#10375588" : "#f4f1e6ea";
      c.fillStyle = water ? (size === -1 ? "#ddf7ffe0" : "white") : "#354742";
      c.strokeText(name, x, sy);
      c.fillText(name, x, sy);
      if (size === 0) {
        c.beginPath();
        c.arc(px, y, 3, 0, Math.PI * 2);
        c.fill();
        c.lineWidth = 1.3;
        c.stroke();
      }
    }
    for (const place of [...this.saved, this.selected]) {
      if (!place) continue;
      const [x, y] = v.apply(project(place[1], place[2]));
      c.beginPath();
      c.arc(x, y, place === this.selected ? 8 : 5, 0, 7);
      c.fillStyle = "#ffbe58";
      c.fill();
      c.strokeStyle = "white";
      c.lineWidth = 2.5;
      c.stroke();
    }
    this.fc.restore();
    this.fc.resetTransform();
    this.fc.clearRect(0, 0, this.flow.width, this.flow.height);
    this.fc.save();
    this.transform(this.fc);
    this.mask(this.fc);
    this.particles = Array.from({ length: Math.round((w * h) / 355) }, () => [
      Math.random() * w,
      Math.random() * h,
      Math.random() * 3,
    ]);
    this.trails(0);
  }
  animate = (time: number) => {
    if (time - this.last > 30 && this.moving && !this.renderId) {
      this.trails(Math.min(0.06, (time - this.last) / 1000));
      this.last = time;
    }
    this.raf = requestAnimationFrame(this.animate);
  };
  trails(dt: number) {
    if (!this.paths.sea || this.layer === 4) return;
    const c = this.fc,
      { view: v, w, h, scale: r } = this;
    c.resetTransform();
    c.clearRect(0, 0, w * r, h * r);
    c.save();
    c.setTransform(r, 0, 0, r, 0, 0);
    const k = N / (32768 * v.k);
    c.lineCap = "round";
    c.lineWidth = 1.3;
    for (let i = 0; i < 5; i++) {
      c.beginPath();
      for (const a of this.particles) {
        if (i === 0) {
          if (a[2] > 3 || a[0] < 0 || a[0] > w || a[1] < 0 || a[1] > h) {
            a[0] = Math.random() * w;
            a[1] = Math.random() * h;
            a[2] = 0;
          }
          const j =
            2 *
            (Math.floor((a[1] - v.y) * k) * N + Math.floor((a[0] - v.x) * k));
          a[3] = this.vectors[j];
          a[4] = this.vectors[j + 1];
          a[0] += a[3] * dt * 66;
          a[1] += a[4] * dt * 66;
          a[2] += dt;
        }
        if (!a[3] && !a[4]) continue;
        const len = Math.min(1, a[2] * 2, (3 - a[2]) * 2) * 5;
        c.moveTo(a[0] - a[3] * i * len, a[1] - a[4] * i * len);
        c.lineTo(a[0] - a[3] * (i + 1) * len, a[1] - a[4] * (i + 1) * len);
      }
      c.strokeStyle = "rgba(236,255,255," + (0.74 - i * 0.14) + ")";
      c.stroke();
    }
    c.restore();
  }
}
