# کجا · Koja

A Persian, RTL apartment search for Tehran. Start with two spending ceilings, inspect offers hidden in descriptions, compare three homes and take a question to the advertiser. The app also checks a pasted listing on-device.

[Try Koja on GitHub Pages](https://amirhosein3000.github.io/koja/)

## Why this search changes the result

An apartment advertised at 250 million tomans down and 25 million monthly disappears under a 20 million rent ceiling. The same ad explicitly offers 400 million down and 20 million monthly. Koja keeps both offers together and shows the words supporting the second one.

Try the example sentence in search. Inspect the parsed filters before applying them. With 800 million down and 20 million monthly, two bedrooms, 60–90 m², parking and a lift, the archive yields **77 stated matches** and **119 more that require negotiation**. Change one budget ceiling at a time or choose two destinations to minimize the longer of two straight-line distances between neighborhood centers. These distances cannot predict commute times.

## What the model does

The [training script](scripts/train_market.py) fits a histogram gradient boosting model on 30,381 earlier observations using neighborhood coordinates, size, construction year, rooms, floor and amenities. Its target is log(monthly asking rent + 0.03 × deposit). On 7,750 ads published after November 1 in the November 8 snapshot, median absolute percentage error was **10.98%** versus **16.14%** using the training neighborhood median per m² multiplied by floor area, with a city fallback. Reposts may occur across dates.

The estimate is a historical reference. Eligibility is decided separately from structured prices, explicit offers and known limits. The browser uses precomputed predictions and deterministic Persian text rules. Run `python scripts/train_market.py` with scikit-learn, pandas and pyarrow to regenerate the predictions.

## Run

Use Node 24 and npm. The archive, illustrations, font and map are local. No model key or database is required.

```powershell
npm ci
npm run dev
```

Open the loopback address printed by Vite. Build with `npm run build` and serve the contents of `dist/` over HTTP. For a local production preview:

```powershell
python -m http.server 4174 --bind 127.0.0.1 --directory dist
```

### Demo path

1. At the default 800M/20M budget, open the first Jamalzadeh result. The 250M/25M headline misses the rent ceiling, but the stated 400M/20M alternative fits. Save it. Select up to three comparison controls, open مقایسه, then reload to check the saved IDs.
2. Open فیلترها. Set 60–90 m², two bedrooms, parking and elevator. Inspect نیاز به توافق for Majidiyeh and موارد ردشده for Soleymani. Try a neighborhood marker, change the budget, and examine the evidence. The excluded tab is limited to archived examples with evidence. It is not a count of all discarded records.
3. Open بررسی متن آگهی and use the sample or paste an explicit pair in millions of tomans. Try a negation such as «قابل تبدیل نیست». Pasted text is never persisted or sent to a service. The copy button writes to the clipboard only when pressed, which may require localhost or HTTPS.

## Data and scope

The archive contains 22,247 Tehran ads last observed on **8 November 2026**. It is a historical, prefiltered sample of asking prices. A Divar link can expire. Each map point is a neighborhood center. Illustrations are decorative. The map suppresses overlapping markers and clicking a visible marker selects the neighborhood. Users can also search all neighborhoods by name.

358 records have short textual evidence, including nine manually curated examples. The rest of the app uses structured fields. Parsing is conservative and rule-based. A stated pair is independent of the assumed monthly 3% conversion rate. Estimates depend on the conversion flag and known bounds, and require confirmation. Real contracts, parking independence and freshness cannot be established from the archive. Saved and comparison IDs use local storage in this browser. Current filters reset on reload.

[Rental attribution and rebuild](public/data/README.md) · [Map attribution and rebuild](public/map/README.md). The derived archive is CC BY-SA 4.0. The source is Tehran rent asks, rent.nlogn.ir, from Divar listings. The basemap uses OpenFreeMap and OpenMapTiles with © OpenStreetMap contributors. The SVG facade illustrations are original. No third-party advertising photos are used.

## Verification

```powershell
npm test
npm run format:check
npm run build
python -B -m unittest discover -s tests -p test_archive.py
```

With the production server running, use Python Playwright and Microsoft Edge for browser checks. Set KOJA_URL to a different address or KOJA_BROWSER to another installed Playwright Chromium channel if necessary.

```powershell
python -m pip install playwright
python -B tests/browser.py
```

The browser suite checks the budget flow, sorting, negative cases, map selection, saved and comparison IDs after a reload, keyboard activation, pasted-text handling, loading recovery and layout at widths from 320 to 1440 px. It runs automated axe checks on representative states and writes screenshots under test-results/. Automated checks do not certify accessibility.

To rebuild the archive, install pandas and pyarrow and run `python scripts/build_archive.py`. The two optional arguments are the pinned train and test parquet paths for offline use. The current snapshot is included so rebuilding is unnecessary for normal development.
