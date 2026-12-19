# Pulse · Morning operations brief

See which service to investigate first, how many requests failed, and whether the problem is getting worse.

## Run locally

With Node.js 22.12 or newer and npm installed, run this from the repository root.

```sh
npm run demo
```

Open [localhost:3000](http://localhost:3000). The first run downloads the [assignment dataset](https://hiring.id8devhub.com/datasets/service-usage.json), caches it under `data/`, installs the locked dependencies and starts Next.js. Later launches reuse the cache. If the dataset host is unavailable, place your supplied file at `data/service-usage.json` and run the same command. Restart the server after replacing the snapshot.

![Pulse overview showing the morning brief, service metrics and error-rate history](docs/overview.png)

## Try the morning workflow

On October 30, search handled 16.3% of requests and accounted for 76.9% of errors. Select **Inspect service** and switch the chart to **Daily p95** to see latency rise to 1,389 ms. Select **Last 7 days** to see the 42,156 errors behind its weekly rate.

The cards and table follow the selected service and inclusive date range. The chart keeps daily history through the range end. The signal compares the two seven-day windows ending on that date. Filter URLs support bookmarks and browser navigation. [Mobile view](docs/mobile.png)

## How the numbers work

- **Error rate** divides the sum of errors by the sum of requests. A zero denominator produces an unavailable value. The cards show percentage change in volume and percentage-point change in rate against the preceding period of equal length. Comparisons require full service-day coverage.
- **Morning signal** compares each service with its own previous week. Both weeks need seven observed days and a nonzero request total. A service qualifies when its rate rises by at least 0.25 percentage points and it records at least 100 additional errors relative to its previous rate at current volume. The service with the largest such increase gets priority. These are explicit triage defaults. For search the baseline implies about 13,147 errors at the latest week's traffic, compared with 42,156 observed.
- **Latency** comes from the supplied daily service p95. The table uses the observation on the range end. Historical p95 values appear only at service level. A fleet percentile would require the underlying distributions.
- **Cost** uses integer cents and includes signed adjustments as reported.

## Data decisions

The feed contains 241 rows for October 1–30. After exact deduplication there are 240 observations, 239 with attributed service identities. Expand **Data quality** to inspect each issue.

| Observation | Handling |
|---|---|
| Oct 12 payment row appears twice | Count the exact duplicate once. |
| Oct 19 has both `payments-api` and `Payments-API` in the same region with different values | Within a colliding date, region and normalized name, keep the uniquely most frequent source spelling as the attributed observation. Ties remain unresolved. The conflicting row contributes to fleet totals as unattributed, with a reconciliation note below the table. |
| Oct 19 has no identifiable gateway row | Show a gap. The ambiguous record resembles gateway traffic, but the source supplies no stable ID to confirm that interpretation. |
| Oct 5 media-resize and Oct 15 auth-api have missing latency | Preserve null latency and all the other measurements. |
| Oct 9 search reports −$130.28 | Retain and flag the signed value. The file gives no billing explanation. |

The latest date in the snapshot anchors the presets. For a quick independent check, the October 30 totals are **1,693,167 requests** and **12,884 errors**. Over the full snapshot the fleet totals are 44,817,354 requests, 168,255 errors and $16,730.00.

## API and implementation

`GET /api/usage?service=search&from=2026-10-24&to=2026-10-30` returns the summary, preceding-period comparison, daily series, service breakdown, ranked signal and data-quality observations. Rates in JSON are percentages, costs are cents, and latency is milliseconds. An invalid service or date range returns HTTP 400. An unavailable snapshot returns 503.

The Next.js route loads the file once per server process. Zod validates the rows. Pure functions in [lib/usage.ts](lib/usage.ts) normalize the snapshot and calculate the report. The React interface consumes the same endpoint, renders charts with Recharts and uses responsive CSS. The snapshot fits in memory.

## Check the work

```sh
npm test
npm run lint
npm run build
npm run typecheck
```

Vitest uses small synthetic records to exercise duplicates, conflicting identities, missing fields, signed costs, weighted rates, date boundaries, regression detection and API responses. The browser walkthrough covers service selection, presets, custom dates, chart metrics, empty search results, the quality panel and phone layout.

## What I would change

Give each upstream service a stable ID and check expected daily coverage during ingestion. That would let an operator reconcile October 19 against an authoritative inventory. With this snapshot, attribution depends on a naming convention and correcting the source requires loading a new file.
