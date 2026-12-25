# Cape Ann Current

A regional planning map for Cape Ann, Massachusetts. [GitHub Pages](https://isaackiniti101-blip.github.io/cape-ann-current/) · [Actions](https://github.com/isaackiniti101-blip/cape-ann-current/actions)

Tap an amber pin or open **Coast guide** for a documented rock-gardening or surf area. These ten locations are geographic references, not launch advice, routes or personal favorites. Only places you save appear in My places. Each area links to a North Shore Paddlers Network trip report. Examples include [Folly Cove](https://www.nspn.org/forums/topic/13954-wed-lunch-paddle-982021-lanes-cove-andrews-point-hurricane-larry/), [Good Harbor Beach](https://www.nspn.org/forums/topic/13340-wed-lunch-paddle-15-992020-cape-ann/) and [Magnolia Point](https://www.nspn.org/forums/topic/13902-wed-lunch-paddle-81121-pavilion-beach-gloucester/). The marker coordinates are approximate water locations near USGS named features.

Tap open water, drag the hour slider or scrub the graph. Change the reference tide station from the timeline when no location is selected. Selecting a location chooses a reference station automatically. The wave symbol on the scale toggles particle motion. Save a snapshot and a personal note in the location sheet’s session log to compare it with another time. Saved places and log entries stay in local storage on the current device.

## iPhone

Open the Pages URL in Safari, tap Share, choose Add to Home Screen, enable Open as Web App if offered, and tap Add. Launch once from the icon while online and wait for the forecast. Check the information panel for the model run and last update. Previously downloaded data may be evicted by iOS. Offline forecasts cannot show new warnings.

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

## Reading the coast

- **Swell** is the swell component of significant wave height. **Waves** includes local wind waves. The corresponding period layers display the provider’s reported periods, not a measured peak period. The moving crests show direction only. They do not model individual waves, refraction or arrival times.
- **Amber pins** use three explicit offshore references (northeast, east and south). The reference distance and approximate bearing from each pin appear beside the swell value. Multiple locations can share a reference. The marine reference also supplies total waves and regional temperature. Wind is a regional 10 m estimate. Dark water without a colored field indicates absent map coverage. An offshore reference never fills a missing channel forecast.
- **Exposure compass** shows bearings with 5 km of uninterrupted mapped water in teal. The arrow points in the direction of swell travel. Land in path means a straight ray toward the swell source intersects mapped land. The calculation samples the local coast every 10 m at 1° intervals. It cannot predict wave shadow, focusing or breaking, and does not account for offshore features beyond 5 km, submerged hazards, tide, diffraction or reflection.
- **Energy** uses the linear wave approximation E = ρgHₛ²/16, with ρ = 1025 kg/m³, g = 9.81 m/s² and Hₛ in metres. Divide by 1000 for kJ/m². This is energy per unit surface area. The available swell period is not identified as energy period, so the app does not publish a power flux. L₀ = gT²/(2π) is a deep-water wavelength for the reported period.
- **Seafloor** displays shaded seabed elevation relative to NAVD88. [NOAA NCEI CUDEM](https://coast.noaa.gov/htdata/raster2/elevation/NCEI_ninth_Topobathy_2014_8483/), tile ncei19_n42x75_w070x75_2021v1, 1/9 arc-second source, averaged to roughly 20 m and quantized at 0.5 m. Source survey accuracy varies. Its datum is different from MLLW and this is not water depth. Rebuild this static map asset with GDAL 3 and `sh scripts/seabed.sh`. The large source GeoTIFF stays outside the repository.

## Interpretation

- NOAA [GoMOFS](https://tidesandcurrents.noaa.gov/ofs/gomofs/gomofs_info.html) S-111 edition 1.0.1 regional DCF2 via noaa-s111-pds. A daily cycle series at 00, 06, 12, 18 UTC. The inspected December 25, 2026 06Z file has 24 three-hour records from +3 through +72 h, nominal depth 4.5 m and EPSG 4326 spacing about 0.0085° in both axes. There are fewer than 72 hours remaining by publication. The slider starts at the current hour or first available record. Intervening hours interpolate vectors. Speed in knots and direction toward true bearings become east and north components rounded to 0.01 kt. The grid starts in the southwest. Spatial interpolation weights valid neighboring cells and suppresses samples with under 55% valid weight. The map fades coverage at this edge. Display smoothing cannot recover small features.
- [Open-Meteo](https://open-meteo.com/) marine and weather forecasts, CC BY 4.0. Regional sample spacing about 7–11 km. Marine requests use 32 open-water nodes, skipping mismatched locations if the grid changes. Model selection and native resolution vary. Identical returned coordinates are deduplicated. Local inverse-distance smoothing has a limited radius. Wind and waves report the direction **from** which they arrive. Animated strokes travel downwind or with wave propagation. Only the current animation encodes speed in knots directly through relative motion. Particle travel is accelerated. The wind angle compares both travel vectors.
- [CO-OPS](https://tidesandcurrents.noaa.gov/) station predictions. Heights in feet relative to MLLW use a half cosine between high and low events, an approximation to the tidal curve. These are reference station heights, not the water level at the selected point. Maximum flood, ebb and slack are discrete predictions. No observed sensor feeds are displayed. Sunrise and sunset use Astral for Gloucester. Eastern time follows daylight saving.
- The Canvas and D3 map uses bundled OpenFreeMap vector geometry for offline use, with a north-up Web Mercator projection. Chart data in public/chart.json is adapted from OpenFreeMap/OpenMapTiles, © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), under ODbL. Coordinates are tile units at zoom 12 with a 4096 extent, relative to tile 1240,1507. The ocean polygon clips all layers. Additional masks use a morphological opening of roughly 370 m or 2 km radius to suppress narrow inlets and restrict coarse products. These conservative exclusions are approximate. Unshaded water has no estimate.
- For regional planning only. No breaking-wave prediction, surf or tidal rapid resolution, automatic safety ratings or navigation guidance. Check official charts, local conditions and [NWS marine warnings](https://marine.weather.gov/MapClick.php?zoneid=ANZ251) independently.
