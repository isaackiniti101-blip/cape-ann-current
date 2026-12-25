# Cape Ann Current

A regional planning map for Frederick Goodman. [GitHub Pages](https://isaackiniti101-blip.github.io/cape-ann-current/) · [Actions](https://github.com/isaackiniti101-blip/cape-ann-current/actions)

Tap the water, drag the hour slider or scrub the graph. Use the bookmark menu for Cape Ann locations. The wave symbol on the scale toggles particle motion. Save a snapshot and a personal note in the location sheet’s session log to compare it with another time. Saved places and log entries stay in local storage on the current device.

## iPhone

After deployment, open the Pages URL in Safari, tap Share, choose Add to Home Screen, enable Open as Web App if offered, and tap Add. Launch once from the icon while online and wait for the forecast. Check the information panel for the model run and last update. Previously downloaded data may be evicted by iOS. Offline forecasts cannot show new warnings.

## Development

Use Python 3.12 and Node 24. From the project root run

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
npm ci
python forecast.py
npm test
npm run dev
```

Open /cape-ann-current/ on Vite's local URL. Run `npm run build` followed by `npx vite preview --host 127.0.0.1 --port 4173` to test the production shell. In another terminal with the same virtual environment, install Playwright with `python -m pip install playwright` and run `python tests/browser.py` on Linux with Chromium installed at /usr/bin/chromium. Set CAPTURES to an existing output directory. Browser tests use a current forecast with multiple hours remaining. The production build includes the forecast in dist only. GitHub Pages compresses static JSON in transit where supported.

## Operations

Pages uses GitHub Actions. The workflow runs on main pushes, manual dispatch and at 02:37, 08:37, 14:37 and 20:37 UTC. Times allow for publication lag. Each run searches backward for a validated regional S-111 file, requests the ancillary products, tests and builds the client, and deploys dist. Forecasts never enter Git. On failure the workflow can restore its last validated Actions cache. Without a valid cache it fails before deployment, preserving the published site. Missing ancillary products are unavailable independently. The browser checks every 15 minutes and when connectivity returns. It labels a forecast stale after nine hours without an update, a cycle age over 12 hours or expiry. After expiry the last frame remains dated and playback stops.

GitHub can disable schedules after 60 days of public repository inactivity. Check the Actions tab monthly. If disabled, enable the workflow there and choose Run workflow. A timestamp in the app is the check for freshness. No server, paid APIs or keep-alive commits are needed.

## Interpretation

- NOAA [GoMOFS](https://tidesandcurrents.noaa.gov/ofs/gomofs/gomofs_info.html) S-111 edition 1.0.1 regional DCF2 via noaa-s111-pds. A daily cycle series at 00, 06, 12, 18 UTC. The inspected December 25, 2026 06Z file has 24 three-hour records from +3 through +72 h, nominal depth 4.5 m and EPSG 4326 spacing about 0.0085° in both axes. There are fewer than 72 hours remaining by publication. The slider starts at the current hour or first available record. Intervening hours interpolate vectors. Speed in knots and direction toward true bearings become east and north components rounded to 0.01 kt. The grid starts in the southwest. Spatial interpolation weights valid neighboring cells and suppresses samples with under 55% valid weight. The map fades coverage at this edge. Display smoothing cannot recover small features.
- [Open-Meteo](https://open-meteo.com/) marine and weather forecasts, CC BY 4.0. Regional sample spacing about 8–11 km. Model selection and native resolution vary. Identical returned coordinates are deduplicated. Local inverse-distance smoothing has a limited radius. Wind and waves report the direction **from** which they arrive. Animated strokes travel downwind or with wave propagation. Only the current animation encodes speed in knots directly through relative motion. Particle travel is accelerated. The wind angle compares both travel vectors.
- [CO-OPS](https://tidesandcurrents.noaa.gov/) nearest station predictions. Heights in feet relative to MLLW use a half cosine between high and low events, an approximation to the tidal curve. These are reference station heights, not the water level at the selected point. Maximum flood, ebb and slack are discrete predictions. No observed sensor feeds are displayed. Sunrise and sunset use Astral for Gloucester. Eastern time follows daylight saving.
- The Canvas and D3 map uses bundled OpenFreeMap vector geometry for offline use, with a north-up Web Mercator projection. Chart data in public/chart.json is adapted from OpenFreeMap/OpenMapTiles, © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), under ODbL. Coordinates are tile units at zoom 12 with a 4096 extent, relative to tile 1240,1507. The ocean polygon clips all layers. Additional masks use a morphological opening of roughly 370 m or 2 km radius to suppress narrow inlets and restrict coarse products. These conservative exclusions are approximate. Unshaded water has no estimate.
- For regional planning only. No bathymetry, breaking-wave prediction, surf or tidal rapid resolution, automatic safety ratings or navigation guidance. Check official charts, local conditions and [NWS marine warnings](https://marine.weather.gov/MapClick.php?zoneid=ANZ251) independently.
