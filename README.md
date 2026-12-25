# Flight Weather

Keep airport forecasts on the record, then compare them with later METAR/SPECI observations. An independent static CoolCode tool using NOAA/NWS Aviation Weather Center reports. No account or API key required.

<!-- coolcode:guide -->
Vancouver and Victoria both reported 4°C on December 6, 2026. Vancouver’s reported visibility was 200 times Victoria’s. Choose **48 hours earlier** to see which airport had fog then. Move the slider through either day or try Toronto, Halifax and Moncton.
Try the strongest winds or the coldest airport, then select a place to see its last 24 hours. Pick a dot to read the weather in everyday units and check the forecast saved before that report. Search by place, province or airport code. The separate airport directory includes facilities without saved weather.
Choose a Halifax report in the 24-hour chart. See which local date it falls on and check the day’s high and low in Weather Archive. When a forecast check is available, open the separate temperature comparison near local noon.
<!-- /coolcode:guide -->

## Same temperature, different view

[Compare Vancouver and Victoria at 12:00 UTC on December 6](https://coolcode.ca/flightweather/?mist=coast&at=2026120612#mist). Both airports reported 4°C and a dew point of 4°C. Vancouver’s visibility was 25 statute miles (about 40 km). Victoria reported fog and ⅛ mile (about 201 m). [Exactly 48 hours earlier](https://coolcode.ca/flightweather/?mist=coast&at=2026120412#mist), at 2°C in both places, Vancouver reported ¼ mile and Victoria 20 miles. Try 13:00 that day too.

- Replay [Toronto Pearson and Billy Bishop](https://coolcode.ca/flightweather/?mist=toronto&at=2026120510#mist) and [Halifax and Moncton](https://coolcode.ca/flightweather/?mist=east&at=2026121701#mist). The earlier/later control keeps the UTC hour fixed. **Featured hour** returns to the selected example on each day. **Link to this hour** opens the displayed date, pair and time.
- Each day uses uniquely timed routine METARs at the whole UTC hour, excluding special reports. The five chosen days have 237 observations out of 240 possible station hours. Raw message, first save time and a link to the retained source edition are available under the replay. The scene is illustrative. The bars compare reported airport visibility on a shared 0–30 statute mile axis.
- The raw visibility field preserves fractions such as `1/8SM`. The provider’s separate numeric value can round that to 0.13. The replay checks that both agree to within half a hundredth of a mile and uses the raw fraction for calculations. It skips ratios for limits such as `10+`, missing readings or automatic reports of 9 miles and up. These conservative rules leave 99 comparable hours. Visibility follows reporting increments. A ratio of reported distances does not quantify actual sight lines, the severity of fog or the cause of a difference.
- Data comes from [NOAA/NWS Aviation Weather Center](https://aviationweather.gov/data/api/). All 237 records were checked against separate historical queries for the five chosen UTC days, comparing the raw message, station, observation time, weather codes, temperature, dew point and decoded visibility. See also [Transport Canada AIM, MET 8](https://tc.canada.ca/sites/default/files/2026-03/aim-2026-1_met_en.pdf).
- The frozen extract in [web/data/fog-days.json](web/data/fog-days.json) is independent of the rolling forecast comparison and local imports. To reproduce it from a checkout containing the [original archive revision](https://github.com/jsdyer/flightweather/tree/95af4a0fd20d5fc0d82267c31949d02837fe7beb/web/data/history), run `python3 scripts/fog_days.py | cmp - web/data/fog-days.json`. Normal hourly refreshes leave this selection intact.

## From a report to a local weather day

[Choose a Halifax report](https://coolcode.ca/flightweather/?airport=CYHZ#workspace). A report just after midnight UTC can belong to the previous day at the airport. The day links use the report timestamp and a verified ICAO to ECCC climate station mapping in `/forecastreceipt/data/station-days.json`. The airport’s time zone determines the date. Ambiguous or absent mappings and imports have no day links.

Weather Archive retrieves daily weather, which can arrive later. Forecast Receipt appears only for an indexed local date with a NOAA GFS prediction and a matching ECCC reading. It checks a temperature near noon independently of the selected METAR or aviation forecast. The small public index is optional and the request carries no report, coordinate or private input.

## Refresh airport codes

The [airport directory](https://coolcode.ca/flightweather/airports/) groups entries by province or territory. Each record links back to its highlighted directory entry. Up to four other records share its name or its reported municipality and region. The identifiers distinguish similarly named facilities, including those listed as closed. These links make no claim about proximity, flight suitability or current operating conditions.

Run `python3 scripts/refresh_airports.py` to retrieve the public OurAirports CSV and update the Canadian subset. Review `web/data/airports.json`, run the normal checks and publish. The community data is distributed under the Unlicense. Its refresh is independent of the hourly airport-weather collector.

## Use it

Open [Flight Weather](https://coolcode.ca/flightweather/). The watchlist covers 32 airports in all ten provinces and three territories. Try [Deer Lake](https://coolcode.ca/flightweather/?airport=CYDF#workspace), [Sydney](https://coolcode.ca/flightweather/?airport=CYQY#workspace) or [Iqaluit](https://coolcode.ca/flightweather/?airport=CYFB#workspace). Airport links select the latest published capture. The airport-code directory uses a separate OurAirports snapshot and links monitored entries back to their saved weather.

[Compare airports across Canada](https://coolcode.ca/flightweather/#across-canada) ranks the latest observation for each monitored airport within three hours of collection. Each card shows its own report time. Rankings cover snapshots, exclude missing values and visibility lower bounds, and use unrounded values with alphabetical ties. A gust ranking cannot establish a daily maximum. The small airport index contains just the comparison fields for these observations. Earlier captures and imported receipts hide the national list.

The day chart ends at the selected capture, even when the airport has no recent readings. Choose wind, gusts, temperature, exact visibility or numeric ceiling including vertical visibility. Lines break at missing readings, duplicate times and gaps over 90 minutes. Choose a dot, use the time menu or step between reports, including corrections. The summary converts knots to km/h and statute miles to km and translates common weather codes using the [AWC report guide](https://aviationweather.gov/help/data/). The original report remains available.

Each observation links to the most recently issued eligible forecast already captured before the observation, including overlapping conditional or changing periods. The wind comparison uses the prevailing speed only when available. Open that edition for all its observations and the original wording.

The page loads one airport history at a time from CoolCode. Follow the airport's Strange Skies link to search all years for its ICAO code, or Terminal Pulse to explore annual passenger records. Check the place and year in each result. A code can appear in a report about a different location. A weather comparison cannot establish what caused an incident.

The latest retained observation, original raw METAR/SPECI, forecast validity periods and original TAF are visible. Wind speed and numeric ceiling charts keep missing values as gaps. Exact observations and forecast values are also in the comparison table and CSV.

The first capture includes a 24-hour METAR/SPECI backfill and the current TAF for each airport. It does **not** pretend those forecasts were collected before the backfilled observations. Leave the hourly collector running and future observations become eligible for the default comparison. Reconstructed mode is useful for reading the forecast and observed reports together immediately, but is not a pre-captured forecast experiment.

This is a weather evidence explorer, not an operational aviation briefing or flight-planning service.

## Expand or customize

Edit [`web/config.json`](web/config.json). Add an airport to the `airports` array, for example:

```json
{"icao":"CYHM","label":"Hamilton","region":"Ontario"}
```

Every airport requires a unique four-letter uppercase ICAO code and a label; `region` is optional. The UI provides an entry builder under **Add another airport**. Any reporting airport supported by AWC can be added; non-reporting codes or airports without TAFs show explicit gaps. Counts and selectors derive from the record. Archived reports from a removed airport are retained until the rolling history expires.

| Setting | Default | Meaning |
| --- | --- | --- |
| `airports` | 32 Canadian airports | Airport watchlist; 1–40 airports per collection |
| `defaultAirport` | `CYVR` | Initially selected airport, falling back to an available airport |
| `observationHours` | `24` | METAR/SPECI lookback per collection; 1–48 hours |
| `historyDays` | `90` | Rolling report/capture window; 2–365 days |
| `requestDelaySeconds` | `1` | Pause after each source request; 1–30 seconds |
| `maxAirports` | `40` | Can lower the safety limit; cannot raise it above 40 |

A push changing the config, collector or refresh workflow starts **Flight Weather · Refresh reports**. You can also run it manually in GitHub Actions. Successful refreshes commit the station files and capture index in `web/data/history/`, then **Flight Weather · Check and publish** tests and deploys the updated site. Ordinary UI/documentation pushes rebuild the existing snapshot without a fresh source fetch. To collect locally:

```sh
python3 scripts/refresh.py
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
```

The workflow schedule is `17 * * * *` (hourly, UTC). Edit `.github/workflows/refresh.yml` to change cadence. GitHub schedules can be delayed or disabled after inactivity; the UI flags collections over four hours old. A failed fetch or malformed response leaves the last ledger untouched, and a failed refresh does not trigger deployment. A valid empty response is recorded as a coverage gap. A collection returning no observations anywhere fails conservatively.

The first successful refresh migrates the original single ledger into a capture index and per-airport files after checking that the archive round trips. Older source checkouts still build. Published `data/ledger.json` retains the original full receipt contract. `data/status.json` provides retrieval time and counts for the catalogue and watchdog. The browser reads `data/picker.json` and a single `data/stations/ICAO.json` receipt. Its save button exports that station's history, or the original receipt when viewing an import. The separate all-airport download can exceed the 30 MB browser import limit. Use individual receipts for portable browser comparisons. The optional [ZIP of airport receipts](https://coolcode.ca/flightweather/data/stations.zip) contains one JSON file per airport with archived coverage. Extract the ZIP first, then import the chosen airport’s JSON. The offline build creates the ZIP from the same station files used by the page and checks each file byte for byte. It warns if the ZIP exceeds 10 MB or a station exceeds the 30 MB import limit. Neither bulk download runs on opening the page.

The public file retains a rolling window; commits in Git preserve older file versions unless repository history is rewritten. Download receipt JSON for an independent copy. **Import receipt JSON** restores a supported collection in this tab only; reload to return to the published record. Current configuration does not invalidate earlier receipts.

## Comparison method

- Reports retain the provider's raw text and decoded fields. Observation time, TAF issue time, TAF validity periods and the tool's first/last capture times are separate.
- A candidate observation must be in the selected TAF's validity interval and occur at or after issue time. Default mode additionally requires observation time **strictly after** first capture. Retrospective mode does not.
- Prevailing BASE/FM groups apply at their encoded start-inclusive/end-exclusive intervals. The latest applicable BASE/FM group is selected. An observation inside an overlapping TEMPO/PROB period keeps that conditional context; the alternative is never substituted for the prevailing group.
- BECMG timing is not deterministic. This implementation conservatively omits the prevailing comparison from the beginning of a BECMG group until a later FM group starts, including its aftermath. It does not silently treat the old forecast as still applicable.
- These are descriptive per-report comparisons, not an overall accuracy grade. Different lead times, amended forecasts, conditional groups and unequal SPECI reporting frequency prevent a simple fair score.
- Wind speed is in knots, direction in true degrees. Calm or variable direction has no angular error. Ceiling is the lowest BKN/OVC layer, or vertical visibility when explicitly reported, in feet above the aerodrome. A missing ceiling or only FEW/SCT is not converted to zero.
- Visibility is in statute miles; the API's `6+` remains `>6`. Lower bounds are never treated as exact values for error scoring. Missing observations and decoded fields remain unavailable.
- Distinct corrected raw/decoded reports retain separate IDs and first capture times. Receipt/ingestion flags do not create duplicates. A first capture does not assert the forecast was unchanged before the tool observed it.

## Source and access

- [AWC Data API and usage restrictions](https://aviationweather.gov/data/api/)
- [Current OpenAPI schema](https://aviationweather.gov/data/schema/openapi.yaml)
- METAR: `/api/data/metar?ids=CYVR&format=json&hours=24`
- TAF: `/api/data/taf?ids=CYVR&format=json` (there is no `hours` query parameter for TAF)

AWC expressly does not permit browser cross-origin API access. GitHub's collector makes bounded server-side HTTPS requests with an identifying User-Agent, and the public page reads only its own saved files. A normal 32-airport collection makes eight observation requests and one forecast request with pauses. Batches at the 400-record ceiling split into smaller groups. An individual station at the limit fails the collection. Temporary transport and server errors receive up to two delayed retries. No private proxy or API key is needed.

NOAA/NWS remains the report source; this is an independent presentation, not an official NOAA service. Follow the source's current usage guidance. Original source requests and capture-level returned counts are retained in the receipt. Terms/guidance reviewed 2026-11-23.

## Privacy and hosting

Search text, configuration entries and imported files stay in tab memory. Selecting a published airport puts its code in the page URL and loads its file from CoolCode. The browser does not query AWC automatically. Following a related link can include a public airport code, place or province. The shared CoolCode counter records aggregate opens, not airport searches or imported reports. There is no persistent local storage and no frontend secret.

Source is in `web/`, collection in `scripts/refresh.py`, pure comparison logic in `web/model.mjs`. The offline build publishes only `dist/` to GitHub Pages at `/flightweather/`. Do not add a CNAME. Tests cover no-lookahead pairing, conditional and BECMG handling, missing values, import validation, expandable configuration and source/capture retention. Browser smoke tests in CI check the actual app at a project subpath and on mobile.

<!-- schedule-reliability -->
## Schedule reliability

GitHub Actions schedules refreshes through [refresh.yml](.github/workflows/refresh.yml). GitHub can disable public schedules after 60 days of inactivity. The weekly [schedule guard](.github/workflows/schedule-guard.yml) asks GitHub to keep the listed workflows and the guard itself enabled. It can restore workflows disabled for inactivity, respects manual disables and never collects data.

The [CoolCode VPS watchdog](https://github.com/jsdyer/jsdyer.github.io/tree/main/services/refresh-watchdog) checks the central registry every five minutes. With GitHub App access, it can request an overdue run through GitHub Actions after a grace period. A dispatch alone does not confirm publication. Compare the [run history](https://github.com/jsdyer/flightweather/actions) with the [published freshness data](https://coolcode.ca/flightweather/data/status.json).
<!-- /schedule-reliability -->

After repeated HTTP 502 or 504 responses, the collector retries smaller airport groups. A failed single-airport request still stops publication. The capture keeps the URLs of successful requests.
