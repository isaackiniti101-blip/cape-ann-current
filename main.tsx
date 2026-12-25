import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Waves,
  Wind,
  Thermometer,
  ArrowRightLeft,
  Bookmark,
  Info,
  Plus,
  Minus,
  LocateFixed,
  Play,
  Pause,
  X,
  Clock3,
  Navigation,
  Sunrise,
  Sunset,
  ChevronRight,
  ChevronDown,
  Layers,
  ExternalLink,
  Activity,
  Trash2,
  MapPin,
  Mountain,
  Zap,
  WavesArrowUp,
  ArrowDown,
} from "lucide-react";
import { Chart, Place } from "./chart";
import { areas, areaFor, reportURL } from "./coast";
import { exposure, bedColors } from "./terrain";
import {
  Data,
  field,
  energy,
  wavelength,
  offshore,
  fromAngle,
  compass,
  isSwell,
  layerOrder,
  rad,
  units,
  scales,
  layers,
  palette,
  format,
  day,
  clock,
  Sample,
  bearing,
  tide,
  project,
} from "./field";
import "./style.css";
const icons = [
  ArrowRightLeft,
  Waves,
  Activity,
  Wind,
  Thermometer,
  WavesArrowUp,
  Zap,
  Mountain,
  Activity,
];
const tideNames = {
  "8441841": "Gloucester",
  "8441571": "Lobster Cove",
  "8441551": "Rockport",
};
type TideStation = keyof typeof tideNames;
function tideStation(point: Place): TideStation {
  const area = areaFor(point);
  if (area) return area.tide;
  const [, x, y] = point;
  const dist = ([, a, b]: Place) => ((a - x) * 0.736) ** 2 + (b - y) ** 2;
  const locations: Place[] = [
    ["8441841", -70.66, 42.61],
    ["8441571", -70.6767, 42.655],
    ["8441551", -70.615, 42.6583],
  ];
  return locations.sort((a, b) => dist(a) - dist(b))[0][0] as TideStation;
}
function tideTrend(events: import("./field").Event[], t: number) {
  const at = events.find(([s]) => s === t);
  if (at) return at[1] === "H" ? "High" : "Low";
  const next = events.find(([s]) => s > t);
  return next ? (next[1] === "H" ? "Rising" : "Falling") : "";
}
const warning = "https://marine.weather.gov/MapClick.php?zoneid=ANZ251";
const now = () => Math.floor(Date.now() / 1000);
const hour = (t: number) => Math.floor(t / 3600) * 3600;
const read = (): Place[] => {
  try {
    return JSON.parse(localStorage.favorites || "[]");
  } catch {
    return [];
  }
};
const eq = (p: Place, q: Place) => p[1] === q[1] && p[2] === q[2];
const num = (v?: number, digits = 1) =>
  v != null && isFinite(v) ? v.toFixed(digits) : "—";
function direction(s?: Sample, from = false) {
  if (!s || Math.hypot(s.u, s.n) < 0.001) return "—";
  const a = Math.round(bearing(s.u, s.n) + (from ? 180 : 0)) % 360;
  return (
    a +
    "° " +
    ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(a / 45) % 8]
  );
}
function App() {
  const root = useRef<HTMLDivElement>(null),
    map = useRef<Chart | null>(null);
  const [data, setData] = useState<Data>(),
    [error, fail] = useState(false),
    [online, network] = useState(navigator.onLine);
  const [time, tick] = useState(now),
    [selected, seek] = useState<number>(),
    [playing, play] = useState(false),
    [moving, motion] = useState(
      !matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
  const [layer, setLayer] = useState(5),
    [relief, terrainReady] = useState<boolean>(),
    [gauge, gaugeChange] = useState<TideStation>("8441841"),
    [menu, open] = useState(""),
    [point, pick] = useState<Place>(),
    [saved, save] = useState(read),
    [loaded, ready] = useState(false);
  const first = Math.max(data?.frames[0][0] || 0, hour(time)),
    last = data?.frames.at(-1)?.[0] || first;
  const start = Math.min(first, last),
    count = (last - start) / 3600,
    t = Math.min(last, Math.max(start, selected ?? start)),
    idx = (t - start) / 3600;
  const stale =
    data &&
    (time - data.cycle > 12 * 3600 ||
      time - data.updated > 9 * 3600 ||
      time > last);
  useEffect(() => {
    const chart = (map.current = new Chart(
      root.current!,
      (p) => {
        pick(p);
        open("");
      },
      () => ready(true),
      terrainReady,
    ));
    const refresh = () => {
      network(navigator.onLine);
      tick(now());
      fetch("./forecast.json", { cache: "no-store" })
        .then(async (r) => ({
          cached: r.headers.has("X-Cached"),
          d: await r.json(),
        }))
        .then(({ d, cached }) => {
          if (!d.frames?.length || !d.cycle || !d.updated) throw Error();
          setData((old) => (!old || old.updated <= d.updated ? d : old));
          fail(cached);
        })
        .catch(() => fail(true));
    };
    const sync = () => tick(now()),
      offline = () => network(false);
    refresh();
    const a = setInterval(refresh, 900000),
      b = setInterval(sync, 60000);
    window.addEventListener("online", refresh);
    window.addEventListener("offline", offline);
    return () => {
      chart.destroy();
      clearInterval(a);
      clearInterval(b);
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", offline);
    };
  }, []);
  useEffect(() => {
    map.current!.update(data, t, layer);
  }, [data, t, layer]);
  useEffect(() => {
    const m = map.current!;
    m.selected = point;
    m.saved = saved;
    m.moving = moving;
    m.queue();
  }, [point, saved, moving, loaded]);
  useEffect(() => {
    if (playing) {
      const id = setTimeout(() => {
        if (t >= last) play(false);
        else seek(t + 3600);
      }, 900);
      return () => clearTimeout(id);
    }
  }, [playing, t, last]);
  const change = (n: number) => {
    seek(start + n * 3600);
    play(false);
  };
  const panel = (s: string) => {
    open(menu === s ? "" : s);
    pick(undefined);
  };
  function toggle(p: Place) {
    let list = saved.filter((q) => !eq(p, q));
    if (list.length === saved.length) {
      const name = prompt(
        "Save this location as",
        p[0] === "Map point" ? "My spot" : p[0],
      )?.trim();
      if (!name) return;
      list = [...saved, [name, p[1], p[2]]];
    }
    try {
      localStorage.favorites = JSON.stringify(list);
      save(list);
    } catch {
      alert("Storage unavailable");
    }
  }
  const station = point ? tideStation(point) : gauge;
  const curve = data?.[station] || [];
  const tideNow = tide(curve, t);
  const hourly = Array.from({ length: count + 1 }, (_, i) =>
    tide(curve, start + i * 3600),
  );
  const min = Math.min(...hourly.map((a) => a ?? 0)),
    max = Math.max(...hourly.map((a) => a ?? 0));
  const tidePath = hourly
    .map((a, i) =>
      a == null
        ? ""
        : (i && hourly[i - 1] != null ? "L" : "M") +
          (i * 600) / (count || 1) +
          "," +
          (26 - ((a - min) / (max - min || 1)) * 22),
    )
    .join("");
  const available =
    layer === 7
      ? relief !== false
      : layer === 0
        ? !!data
        : (layer === 3 ? data?.wind : data?.marine)?.some((r) => {
            const index = (t - r[2]) / 3600;
            return (
              r[
                layer === 4
                  ? 6
                  : layer === 8
                    ? 5
                    : layer === 2
                      ? 9
                      : isSwell(layer)
                        ? 7
                        : 3
              ]?.[index] != null
            );
          });
  const unavailable = (!!data || layer === 7) && !available;
  const status = [
    !online && "Offline",
    !data
      ? error
        ? "Forecast unavailable"
        : "Fetching forecasts…"
      : stale
        ? "Stale forecast"
        : error && online
          ? "Refresh failed"
          : null,
    unavailable && "Layer unavailable",
    data && start > time && "Starts " + clock(start),
  ]
    .filter(Boolean)
    .join(" · ");
  const choices = layerOrder.map((i) => {
    const name = layers[i];
    const Icon = icons[i];
    return (
      <button
        key={i}
        aria-pressed={layer === i}
        onClick={() => {
          setLayer(i);
          open("");
        }}
      >
        <Icon />
        {name}
      </button>
    );
  });
  const native = data?.frames.some((f) => f[0] === t);
  const step = count > 48 ? 6 : count > 24 ? 3 : 1;
  return (
    <>
      <div id="map" ref={root} aria-label="Cape Ann interactive forecast map" />
      <header>
        <button
          className="brand"
          onClick={() => {
            map.current?.home();
            panel("");
          }}
        >
          <img src="./icon.svg" />
          Cape Ann Current
        </button>
        <div className="group">
          <button aria-label="Saved locations" onClick={() => panel("saved")}>
            <Bookmark />
          </button>
          <button
            aria-label="Forecast information"
            onClick={() => panel("info")}
          >
            <Info />
          </button>
        </div>
      </header>
      <div className="rail">{choices}</div>
      <button
        className="guide"
        aria-pressed={menu === "guide"}
        onClick={() => panel("guide")}
      >
        <MapPin />
        Coast guide
      </button>
      <button className="mobile" onClick={() => panel("layers")}>
        <Layers />
        {layers[layer]}
        <ChevronDown />
      </button>
      <div className={"tools" + (point ? " inspecting" : "")}>
        <button
          className="north"
          aria-label="Reset north-up view"
          onClick={() => map.current?.home()}
        >
          N<Navigation />
        </button>
        <div className="group">
          <button aria-label="Zoom in" onClick={() => map.current?.change(1.5)}>
            <Plus />
          </button>
          <button
            aria-label="Zoom out"
            onClick={() => map.current?.change(1 / 1.5)}
          >
            <Minus />
          </button>
        </div>
        <button
          aria-label="Recenter Cape Ann"
          onClick={() => map.current?.home()}
        >
          <LocateFixed />
        </button>
      </div>
      <section className="legend">
        <div>
          <strong>
            {
              [
                "Surface current",
                "Significant waves",
                "Swell period",
                "Wind · 10 m",
                "Sea temperature",
                "Swell height",
                "Swell energy",
                "Bed · NAVD88",
                "Wave period",
              ][layer]
            }
          </strong>{" "}
          {units[layer]}
          {layer === 7 && relief == null && (
            <small className="interp"> Loading…</small>
          )}
          {layer === 0 && data && !native && (
            <small className="interp"> · Interpolated</small>
          )}
          {layer !== 4 && layer !== 7 && (
            <button
              aria-label="Toggle particle motion"
              aria-pressed={moving}
              onClick={() => motion(!moving)}
            >
              <Waves />
            </button>
          )}
        </div>
        <div
          className="bar"
          style={{
            background:
              "linear-gradient(90deg," +
              (layer === 7 ? bedColors : palette).join(",") +
              ")",
          }}
        />
        <div className="numbers">
          {scales[layer].map((v, i) => (
            <span key={v}>
              {v}
              {i === 5 ? "+" : ""}
            </span>
          ))}
        </div>
      </section>
      <a
        className="credit"
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
      >
        © OpenStreetMap · OpenFreeMap
      </a>
      {status && (
        <button className="status" onClick={() => panel("info")}>
          {status}
          {data &&
            " · Updated " + day(data.updated) + " " + clock(data.updated)}
        </button>
      )}
      <footer className={tidePath && count ? "tidal" : ""}>
        {tidePath && count > 0 && (
          <div className="tideline">
            <label>
              {tideNames[station]} tide {point ? "" : "⌄"}
              {!point && (
                <select
                  aria-label="Tide station"
                  value={gauge}
                  onChange={(e) => gaugeChange(e.target.value as TideStation)}
                >
                  {Object.entries(tideNames).map(([id, name]) => (
                    <option value={id} key={id}>
                      {name}
                    </option>
                  ))}
                </select>
              )}
            </label>
            <span>
              {num(tideNow)} ft MLLW · {tideTrend(curve, t)}
            </span>
          </div>
        )}
        <div className="date">
          <button
            className="play"
            aria-label={playing ? "Pause" : "Play"}
            disabled={!count}
            onClick={() => {
              if (t === last) seek(start);
              play(!playing);
            }}
          >
            {playing ? <Pause /> : <Play />}
          </button>
          <div>
            <b>{day(t)}</b> <span>{clock(t)} ET</span>
          </div>
          <button
            className="now"
            onClick={() => {
              seek(undefined);
              play(false);
            }}
          >
            <Clock3 />
            Now
          </button>
        </div>
        <div className="track">
          {tidePath && count > 0 && (
            <svg
              className="tidalplot"
              viewBox="0 0 600 30"
              preserveAspectRatio="none"
              aria-label="Predicted tide curve"
            >
              <path
                d={tidePath}
                fill="none"
                stroke="#64dec9"
                strokeWidth="1.6"
                vectorEffect="non-scaling-stroke"
              />
              <path
                d={"M" + (600 * idx) / count + " 0v30"}
                stroke="#ffffff"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          )}
          <div className="ticks">
            {Array.from({ length: count + 1 }, (_, i) => {
              const stamp = start + i * 3600;
              const label = format(stamp, { hour: "numeric" })
                .replace(" ", "")
                .toLowerCase();
              return (
                <i key={i} style={{ left: (i / (count || 1)) * 100 + "%" }}>
                  {i % step === 0 && (
                    <span className={i % (step * 2) ? "minor" : ""}>
                      {label}
                    </span>
                  )}
                </i>
              );
            })}
          </div>
          <input
            type="range"
            aria-label="Forecast hour"
            min={0}
            max={count}
            value={idx}
            onChange={(e) => change(+e.target.value)}
            style={
              {
                "--progress": (idx / (count || 1)) * 100 + "%",
              } as React.CSSProperties
            }
          />
        </div>
        <button className="source" onClick={() => panel("info")}>
          <span>
            {layer === 7
              ? "NOAA CUDEM"
              : layer === 0
                ? "NOAA GoMOFS"
                : "Open-Meteo"}{" "}
            ·{" "}
            {layer === 0
              ? native
                ? "3h model"
                : "Interpolated"
              : layer === 7
                ? "2021"
                : "Regional"}
          </span>
          <span>
            {data ? "Updated " + clock(data.updated) + " ET" : "No update"}
          </span>
        </button>
      </footer>
      {(menu || point) && (
        <aside
          key={menu || point?.slice(1).join(",")}
          className={point ? "detail" : menu === "guide" ? "guidePanel" : menu}
          role="dialog"
          aria-label={point?.[0] || menu}
        >
          <div className="top">
            <h2>
              {point?.[0] ||
                (
                  {
                    info: "Forecast details",
                    saved: "My places",
                    guide: "Coast guide",
                    layers: "Forecast layers",
                  } as Record<string, string>
                )[menu]}
            </h2>
            {point && (
              <button aria-label="Save location" onClick={() => toggle(point)}>
                <Bookmark
                  fill={
                    saved.some((q) => eq(q, point)) ? "currentColor" : "none"
                  }
                />
              </button>
            )}
            <button aria-label="Close" onClick={() => panel("")}>
              <X />
            </button>
          </div>
          {menu === "layers" && choices}
          {menu === "guide" && (
            <>
              <p className="intro">
                Rock gardens and surf from local trip reports. Pins mark areas,
                not launch points or routes.
              </p>
              {areas.map(({ point: p, kind }) => (
                <div key={p[0]} className="place coast">
                  <button
                    onClick={() => {
                      map.current!.focus(p);
                      pick(p);
                      open("");
                    }}
                  >
                    <i />
                    {p[0]}
                    <small>{kind}</small>
                    <ChevronRight />
                  </button>
                </div>
              ))}
              <p>Each entry links to the North Shore Paddlers Network.</p>
            </>
          )}
          {menu === "saved" && (
            <>
              {saved.map((p, i) => (
                <div className="place" key={i}>
                  <button
                    onClick={() => {
                      map.current!.focus(p);
                      pick(p);
                      open("");
                    }}
                  >
                    <MapPin />
                    {p[0]}
                    <ChevronRight />
                  </button>
                  {i < saved.length && (
                    <button aria-label="Remove" onClick={() => toggle(p)}>
                      <Trash2 />
                    </button>
                  )}
                </div>
              ))}
              <p>
                Tap water or a guide pin and bookmark it to save a location on
                this device.
              </p>
              <button className="browse" onClick={() => panel("guide")}>
                <MapPin />
                Browse the coast guide
              </button>
            </>
          )}
          {menu === "info" && (
            <>
              <a className="link" target="_blank" href={warning}>
                NWS warnings · Massachusetts Bay <ExternalLink />
              </a>
              <a
                className="link"
                target="_blank"
                href="https://marine.weather.gov/MapClick.php?zoneid=ANZ250"
              >
                NWS warnings · East of Cape Ann <ExternalLink />
              </a>
              <p>
                Regional planning only. Use official charts, local observations
                and warnings for navigation. Models cannot resolve tidal rapids,
                breaking waves or small eddies.
              </p>
              {data && (
                <p>
                  GoMOFS cycle · {day(data.cycle)}, {clock(data.cycle)} ET
                  <br />
                  Last update · {day(data.updated)}, {clock(data.updated)} ET
                  <br />
                  Last frame · {day(last)}, {clock(last)} ET
                </p>
              )}
              <h3>Swell & exposure</h3>
              <p>
                Paired crests move in the travel direction. Their animation
                speed and spacing are illustrative. Swell excludes local wind
                waves. The Waves layer shows combined significant height.
              </p>
              <p>
                Guide pins use a separate open-water reference. The compass
                shows straight clear-water bearings over 5 km from the marker.
                It omits refraction, diffraction, reflection and submerged
                hazards. Swell may reach a site from other directions.
              </p>
              <p>
                Mean swell energy per sea area is ρgHₛ²/16 in J/m², with
                seawater density 1025 kg/m³ and height in metres. This is
                offshore energy density, not breaking-wave power.
              </p>
              <h3>Seafloor</h3>
              <p>
                <a href="https://coast.noaa.gov/htdata/raster2/elevation/NCEI_ninth_Topobathy_2014_8483/">
                  NOAA NCEI CUDEM
                </a>{" "}
                · 2021 · shaded elevations averaged over ~20 m. Zero is NAVD88.
                Do not subtract MLLW tide heights to calculate water depth.
                Small rocks may be missing.
              </p>
              <h3>Surface currents</h3>
              <p>
                <a href="https://tidesandcurrents.noaa.gov/ofs/gomofs/gomofs_info.html">
                  NOAA GoMOFS
                </a>{" "}
                S-111 · {data?.depth} m depth · roughly 0.7 × 0.94 km grid.
                Three-hour vectors point TO true bearings. Intermediate hours
                blend east and north components. Motion is accelerated.
              </p>
              <h3>Wind, waves & temperature</h3>
              <p>
                <a href="https://open-meteo.com/">Open-Meteo</a> regional hourly
                models sampled about 7–11 km apart. Native grids vary and may be
                coarser. Wind and waves are reported FROM true bearings. Trails
                show travel direction. Color smoothing adds no resolution. Dark
                unshaded water has no estimate.
              </p>
              <h3>Tides & currents</h3>
              <p>
                NOAA CO-OPS predictions, not observations. Tide estimates use a
                half cosine between predicted extremes. Station current events
                are discrete. All times are Eastern.
              </p>
              <p>
                Chart © <a href="https://openfreemap.org">OpenFreeMap</a> ·{" "}
                <a href="https://openmaptiles.org/">OpenMapTiles</a> ·{" "}
                <a href="https://www.openstreetmap.org/copyright">
                  OpenStreetMap contributors
                </a>
                . Weather © Open-Meteo CC BY 4.0.
              </p>
              <p>
                Coast guide locations are approximate. Names checked against
                USGS geographic names. See each historical trip report for
                individual paddlers’ experiences.
              </p>
              <p>For Frederick Goodman · Christmas 2026</p>
            </>
          )}
          {point &&
            (data && loaded ? (
              <Details
                {...{
                  data,
                  relief,
                  layer,
                  point,
                  t,
                  start,
                  count,
                  change,
                  chart: map.current!,
                }}
              />
            ) : (
              <p>Forecast unavailable</p>
            ))}
        </aside>
      )}
    </>
  );
}
function Details({
  data: d,
  relief,
  layer,
  point,
  t,
  start,
  count,
  change,
  chart,
}: {
  data: Data;
  relief?: boolean;
  layer: number;
  point: Place;
  t: number;
  start: number;
  count: number;
  change: (i: number) => void;
  chart: Chart;
}) {
  const area = areaFor(point);
  type Entry = {
    time: number;
    cycle: number;
    point: Place;
    summary: string;
    note: string;
  };
  const [log, setLog] = useState<Entry[]>(() => {
    try {
      return JSON.parse(localStorage.capeAnnLog || "[]");
    } catch {
      return [];
    }
  });
  function persist(entries: Entry[]) {
    try {
      localStorage.capeAnnLog = JSON.stringify(entries);
      setLog(entries);
    } catch {
      alert("Device storage unavailable");
    }
  }
  const [, x, y] = point,
    p = project(x, y),
    sea = chart.contains("sea", p),
    local = sea && chart.contains("regional", p),
    wide = sea && chart.contains("offshore", p);
  const [graph, show] = useState(
    !area && !wide ? 1 : [0, 2, 3, 6].includes(layer) ? layer : 5,
  );
  const sample = (l: number, s = t) => {
    if (area) {
      if (l === 5 || l === 1) return offshore(d, s, area.reference, l === 5);
      if (l === 3) return field(d, s, 3)(x, y);
      if (l === 4) return field(d, s, 4)(...area.reference);
    }
    return (l === 0 ? local : wide) ? field(d, s, l)(x, y) : undefined;
  };
  const c = sample(0),
    a = sample(1),
    w = sample(3),
    temp = sample(4),
    swell = sample(5);
  const z = sea && relief ? chart.terrain.elevation(p) : undefined;
  const [dx, dy] = area
    ? [(area.reference[0] - x) * Math.cos(y * rad), area.reference[1] - y]
    : [0, 0];
  const ref = area
    ? num(Math.hypot(dx, dy) * 60) + " nm " + compass(bearing(dx, dy))
    : "regional grid";
  const station = tideStation(point);
  const near = (ids: string[], positions: number[][]) =>
    ids[
      positions
        .map(([i, j]) => ((x - i) * 0.736) ** 2 + (y - j) ** 2)
        .reduce((best, v, i, arr) => (v < arr[best] ? i : best), 0)
    ];
  const event = area
    ? area.reference[1] === 42.70833
      ? "ACT0831"
      : "ACT0836"
    : (near(
        ["ACT0831", "ACT0836", "ACT0841"],
        [
          [-70.685, 42.66833],
          [-70.675, 42.58167],
          [-70.67333, 42.61],
        ],
      ) as `ACT${number}`);
  const events = d[station] || [],
    sun = d.sun.find(([s]) => day(s) === day(t));
  const series = Array.from({ length: count + 1 }, (_, i) => {
    const stamp = start + i * 3600;
    if (graph === 1) return tide(events, stamp);
    if (graph === 3 || graph === 0) return sample(graph, stamp)?.value;
    const s = sample(5, stamp);
    return graph === 2
      ? s?.extra
      : graph === 6
        ? s
          ? energy(s.value)
          : undefined
        : s?.value;
  });
  const vals = series.filter((v) => v != null) as number[],
    lo = Math.min(0, ...vals),
    hi = Math.max(0.01, ...vals);
  const path = series
    .map((v, i) =>
      v == null
        ? ""
        : (i && series[i - 1] != null ? "L" : "M") +
          (i * 300) / (count || 1) +
          "," +
          (58 - (54 * (v - lo)) / (hi - lo)),
    )
    .join("");
  const alignment =
    c && w && c.value > 0 && w.value > 0 && Math.hypot(w.u, w.n) > 0.01
      ? (c.u * w.u + c.n * w.n) / c.value / Math.hypot(w.u, w.n)
      : undefined;
  const summary = [
    swell &&
      "Offshore swell " +
        num(swell.value) +
        " ft · " +
        num(swell.extra) +
        " s from " +
        direction(swell, true) +
        " (" +
        ref +
        ")",
    c && num(c.value, 2) + " kt to " + direction(c),
    w && "Wind " + num(w.value) + " kt from " + direction(w, true),
    a && "Waves " + num(a.value) + " ft",
    "Tide " + num(tide(events, t)) + " ft",
  ]
    .filter(Boolean)
    .join(" · ");
  function record() {
    const note = prompt("Session note (optional)");
    if (note != null)
      persist([{ time: t, cycle: d.cycle, point, summary, note }, ...log]);
  }
  return (
    <>
      {area && (
        <div className="byline">
          <span>{area.kind}</span>
          <a href={reportURL(area)} target="_blank" rel="noreferrer">
            Trip report <ExternalLink />
          </a>
        </div>
      )}
      {layer === 7 && <Bed z={z} />}
      {!area && !wide && (
        <p>
          Outside regional wave coverage. See the station tide below or use the
          Coast guide for an offshore reference.
        </p>
      )}
      {(area || wide) && (
        <>
          <div className="swellhead">
            <div>
              <small>Offshore swell · {ref}</small>
              <div className="height">
                {swell ? (
                  <>
                    {num(swell.value)} <em>ft</em> <span>at</span>{" "}
                    {num(swell.extra)} <em>s</em>
                  </>
                ) : (
                  "Unavailable"
                )}
              </div>
              <p>
                From {direction(swell, true)} ·{" "}
                {swell ? num(energy(swell.value), 2) : "—"} kJ/m²
              </p>
            </div>
            {area && <Rose point={point} chart={chart} swell={swell} />}
          </div>
        </>
      )}
      <div className="tidesummary">
        <div>
          {tideNames[station]} tide<b>{num(tide(events, t))} ft</b>
          <small>{tideTrend(events, t)} · MLLW</small>
        </div>
        <div>
          Regional wind<b>{w ? num(w.value) + " kt" : "—"}</b>
          <small>From {direction(w, true)}</small>
        </div>
        <div>
          Gusts<b>{w?.extra != null ? num(w.extra) + " kt" : "—"}</b>
          <small>10 m wind</small>
        </div>
      </div>
      <div className="tabs">
        {(
          [
            [5, "Swell"],
            [2, "Period"],
            [6, "Energy"],
            [1, "Tide"],
            [3, "Wind"],
            [0, "Flow"],
          ] as const
        ).map(([i, s]) => (
          <button key={i} aria-pressed={graph === i} onClick={() => show(i)}>
            {s}
          </button>
        ))}
      </div>
      {path && count ? (
        <>
          <div className="graph">
            <svg viewBox="0 0 300 62" preserveAspectRatio="none">
              <path d={path} stroke="#067e81" strokeWidth="2" fill="none" />
              <path
                stroke="#db743a"
                d={"M" + (((t - start) / 3600) * 300) / count + " 0v62"}
              />
            </svg>
            <input
              type="range"
              aria-label="Inspect graph hour"
              min={0}
              max={count}
              value={(t - start) / 3600}
              onChange={(e) => change(+e.target.value)}
            />
          </div>
          <small>
            {clock(t)} · {num(series[(t - start) / 3600], 2)}{" "}
            {graph === 1 ? "ft MLLW" : units[graph]} · peak{" "}
            {num(Math.max(...vals), 2)} over {count} h
          </small>
        </>
      ) : (
        <p>Series unavailable here</p>
      )}
      {area && <p className="fieldnote">{area.note}</p>}
      {area && (
        <small>
          Historical report only. Offshore values cannot predict breaking waves
          or flow through rocks.
        </small>
      )}
      {swell && (
        <p>
          Deep-water wavelength at this period ·{" "}
          {swell.extra ? num(wavelength(swell.extra), 0) + " m" : "—"}
        </p>
      )}
      <div className="grid">
        {[
          ["Current", num(c?.value, 2) + " kt", "To " + direction(c)],
          [
            "Total waves",
            num(a?.value) + " ft",
            "From " + direction(a, true) + " · " + num(a?.extra) + " s",
          ],
          [
            "Sea surface",
            num(temp?.value) + " °F",
            area ? "Offshore" : "Regional",
          ],
          ["Seafloor", num(z) + " m", "NAVD88 · static"],
        ].map(([name, val, sub]) => (
          <div key={name}>
            {name}
            <b>{val.startsWith("—") ? "Unavailable" : val}</b>
            {val.startsWith("—") ? "No estimate" : sub}
          </div>
        ))}
      </div>
      {alignment !== undefined && (
        <p>
          Wind {alignment < 0 ? "opposes" : "follows"} current ·{" "}
          {num(Math.acos(Math.max(-1, Math.min(1, alignment))) / rad, 0)}° apart
        </p>
      )}
      <h3>{tideNames[station]} · Tide predictions</h3>
      {["H", "L"].map((k) => {
        const e = events.find((r) => r[0] > t && r[1] === k);
        return (
          <p key={k}>
            Next {k === "H" ? "high" : "low"} ·{" "}
            {e
              ? day(e[0]) + " " + clock(e[0]) + " · " + num(e[2]) + " ft"
              : "Unavailable"}
          </p>
        );
      })}
      <h3>Reference current station · {event}</h3>
      <small>
        {event === "ACT0831"
          ? "Annisquam Harbor Light"
          : event === "ACT0836"
            ? "Gloucester Harbor entrance"
            : "Blynman Canal entrance"}
      </small>
      {d[event]
        ?.filter((r) => r[0] > t)
        .slice(0, 3)
        .map(([s, k, v]) => (
          <p key={s}>
            {k === "slack"
              ? "Slack"
              : "Max " + k + " " + num(Math.abs(v), 2) + " kt"}{" "}
            · {day(s)} {clock(s)}
          </p>
        )) || "Unavailable"}
      {sun && (
        <p>
          <Sunrise /> {clock(sun[0])}　 <Sunset /> {clock(sun[1])}
        </p>
      )}
      <details>
        <summary>Session log & comparison</summary>
        <p>
          Selected forecast · {day(t)} {clock(t)}
        </p>
        <p>{summary}</p>
        <button className="log" onClick={record}>
          Save forecast & note
        </button>
        {log.map((entry, i) => (
          <div className="entry" key={i}>
            <button
              aria-label="Delete entry"
              onClick={() => persist(log.filter((_, j) => i !== j))}
            >
              <Trash2 />
            </button>
            <b>
              {entry.point[0]} · {day(entry.time)} {clock(entry.time)}
            </b>
            <p>
              {entry.point[2].toFixed(3)} N · {(-entry.point[1]).toFixed(3)} W ·
              Run {day(entry.cycle)} {clock(entry.cycle)}
            </p>
            <p>{entry.summary}</p>
            {entry.note}
          </div>
        ))}
        <small>
          Forecast snapshots and personal notes on this device only.
        </small>
      </details>
      <small>
        {y.toFixed(4)}° N · {(-x).toFixed(4)}° W · {clock(t)} ET
        <br />
        {area && (
          <>
            Marine reference · {area.reference[1].toFixed(3)}° N ·{" "}
            {(-area.reference[0]).toFixed(3)}° W<br />
          </>
        )}
        CO-OPS {station} · Tide curve interpolated between extremes. GoMOFS{" "}
        {d.depth} m · ~0.7 × 0.94 km · 3 h vectors. Open-Meteo regional grid
        sampled at ~7–11 km. No channel estimates.
      </small>
    </>
  );
}
function Bed({ z }: { z?: number }) {
  return (
    <p className="bed">
      {z == null
        ? "Seafloor unavailable"
        : num(z) + " m NAVD88 · seabed elevation"}
      <br />
      Static terrain. Do not use for water depth.
    </p>
  );
}
function Rose({
  point,
  chart,
  swell,
}: {
  point: Place;
  chart: Chart;
  swell?: Sample;
}) {
  const [, x, y] = point;
  const rays = React.useMemo(
    () => exposure(chart.paths.sea, x, y),
    [chart, x, y],
  );
  const angle = fromAngle(swell);
  const arcs = rays
    .map((length, i) =>
      length === 5000
        ? "M" +
          (46 + 28 * Math.sin(i * rad)) +
          "," +
          (46 - 28 * Math.cos(i * rad)) +
          "L" +
          (46 + 37 * Math.sin(i * rad)) +
          "," +
          (46 - 37 * Math.cos(i * rad))
        : "",
    )
    .join("");
  const blocked = angle != null && rays[Math.round(angle) % 360] < 5000;
  return (
    <>
      <svg
        className="rose"
        viewBox="0 0 92 92"
        role="img"
        aria-label="Mapped coastal exposure and swell travel"
      >
        <circle
          cx="46"
          cy="46"
          r="32.5"
          stroke="#dce2df"
          fill="none"
          strokeWidth="9"
        />
        <path stroke="#159891" strokeWidth="1.4" d={arcs} />
        <text x="46" y="8" textAnchor="middle">
          N
        </text>
        {angle != null && (
          <g
            transform={"rotate(" + angle + " 46 46)"}
            stroke="#be552c"
            strokeWidth="3.5"
            fill="none"
            strokeLinecap="round"
          >
            <path d="M46 25V65 M38 56L46 65L54 56" />
          </g>
        )}
      </svg>
      <div className="key">
        <i />
        Open to 5 km{" "}
        {angle != null && (
          <>
            <ArrowDown />
            Swell travel
          </>
        )}
        {blocked && <strong>Land in path</strong>}
      </div>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js");
