# Pulse · Morning operations brief

On October 30, search handled **16.3% of requests** and produced **76.9% of errors**. For an operations lead with ten minutes to review eight services, that makes search the first place to look. Pulse finds the service from the data, shows what changed against its own baseline, and accounts for the records that could distort that decision.

## Run locally

From the repository root, with Node.js 22.12 or newer and npm installed, run the demo command.

```sh
npm run demo
```

Open [localhost:3000](http://localhost:3000). The first launch needs internet access to fetch the [official dataset](https://hiring.id8devhub.com/datasets/service-usage.json) and install the dependencies pinned in the lockfile. Later launches reuse both. To use a supplied copy, place it at `data/service-usage.json` before starting. Restart after replacing the file.

![October 30 overview showing the search investigation, three fleet metrics and daily error rates for search and all services](docs/overview.png)

[Mobile screenshot](docs/mobile.png) · [Data decisions](#accounting-for-the-imperfect-records) · [API](#api) · [Verification](#verification)

## A two-minute investigation

1. **Open the latest day.** The three cards put 12,884 errors in the context of 1,693,167 requests and a fleet error rate of 0.76%. Of those errors, 9,911 came from search.
2. **Select Inspect service → Last 7 days.** Search traffic fell 2.6% from the previous week. Errors rose from 13,495 to 42,156. Total errors show the scale of the problem, while the weighted rate shows how the experience changed per request.
3. **Switch the chart to Daily p95.** Search latency rose from 225 ms on October 20 to 1,389 ms on October 30. Those two trends give the lead a reason to investigate search. Determining the cause would require evidence such as traces or deployment history.

![Search investigation with 42,156 errors in the selected week, daily p95 history and the service breakdown](docs/search-investigation.png)

The cards summarize October 24–30. The chart deliberately retains earlier daily observations so the operator can see when latency started moving.

## How Pulse chooses a service

The morning signal compares the seven calendar days ending on the selected end date with the seven immediately before them. Each service needs observations on **all seven days in both windows** and a positive request total in each. Two full weeks give both windows the same weekday mix.

| Search | October 17–23 | October 24–30 |
|---|---:|---:|
| Requests | 1,605,568 | 1,564,182 |
| Errors | 13,495 | 42,156 |
| Weighted error rate | 0.84% | 2.70% |
| Reported net cost | $791.39 | $782.03 |

At the earlier week's rate, the later week's traffic would have produced about **13,147 errors**. The difference between that estimate and the 42,156 observed is **29,009 additional errors**. The calculation uses the unrounded rates.

```text
prior rate      = prior errors / prior requests
expected errors = current requests × prior rate
excess errors   = round(current errors − expected errors)
```

A service qualifies when its error rate increases by at least **0.25 percentage points** and it has at least **100 excess errors**. The first condition captures a meaningful change per request. The second considers how much traffic that change affected. Pulse ranks qualifying services by excess errors and shows the largest. If none qualify, the page says so. These thresholds are triage choices for this snapshot. Latency and cost are available to investigate the result and carry no weight in the ranking.

## Accounting for the imperfect records

The October 1–30, 2026 snapshot spans eight services and four regions. The hardest decision involved two October 19 rows in the same region. Lowercasing the names would assign both to payments.

| Source label | Requests | Errors | Daily p95 | Cost |
|---|---:|---:|---:|---:|
| `payments-api` | 95,398 | 445 | 183 ms | $96.98 |
| `Payments-API` | 588,035 | 737 | 46 ms | $147.03 |

The second row resembles gateway traffic, and that day has no identifiable gateway observation. Its identity remains uncertain. Pulse groups by date, region and normalized service name. When rows collide, the observation with the uniquely most frequent original spelling across the deduplicated file retains attribution. Ties stay unresolved. This spelling rule is an assumption. It preserves the ambiguous row's measurements in the fleet and leaves a visible gap in gateway history.

| Full-snapshot reconciliation | Rows | Requests | Errors | Net cost |
|---|---:|---:|---:|---:|
| Attributed to named services | 239 | 44,229,319 | 167,518 | $16,582.97 |
| Unattributed | 1 | 588,035 | 737 | $147.03 |
| **Fleet total** | **240** | **44,817,354** | **168,255** | **$16,730.00** |

![October 19 attribution note and expanded quality panel listing the six observations across the snapshot](docs/attribution-review.png)

| Other observation | Decision and effect |
|---|---|
| An identical October 12 payments record appears twice | Deduplicating the seven validated fields reduces 241 input rows to 240. It prevents 92,895 requests, 280 errors and $92.04 from being counted twice. |
| Media-resize on October 5 and auth-api on October 15 report null latency | Draw a gap and retain their requests, errors and costs. A missing observation and an observed zero have different meanings. |
| Search reports −$130.28 on October 9 | Keep the signed value in reported net cost and flag it. The file gives no explanation for the entry. |

## Product and engineering decisions

The build started with the operator's first decision, then worked back to the three headline metrics, the evidence needed to inspect them, and the data rules needed to trust them. A small API and service filter cover the core brief. Date selection, search, the morning signal and tests support that same investigation.

| Decision | Behavior |
|---|---|
| Show traffic, errors and weighted error rate together | The rate is total errors divided by total requests, expressed as a percentage. This accounts for unequal service volumes. A zero denominator yields an unavailable rate. |
| Compare equivalent periods | Card deltas use the preceding interval of equal length. Volume changes are percentages. Rate changes are percentage points. Comparisons require complete daily coverage for the selected service, or for every named service in fleet view. |
| Anchor time to the file | The latest observation supplies the reporting date. Presets cover the latest day, seven days, fourteen days and the full snapshot. Custom bounds are inclusive. |
| Keep context while narrowing the view | Service and date filters update the URL, cards and table. Chart history runs from the snapshot start through the selected end. The table initially sorts by errors. Text search narrows its rows. Each sparkline shows up to ten daily error rates. |
| Respect measurement units | The service table uses the end date's daily p95 in milliseconds when a single observation is available. Computing a fleet p95 would require latency distributions. Costs are summed in integer cents. |
| Keep the screen legible on a phone | The overview puts the signal and its investigation action first. The heading and reporting date stack at small widths, and the service table scrolls horizontally to preserve its columns. |
| Fit the architecture to the source | A single Next.js application serves the React page and HTTP API. The validated snapshot fits in memory, so a reviewer can run the project with Node, npm and the supplied data. |

<details>
<summary><strong>Input contract and implementation map</strong></summary>

| Input field | Validation and use |
|---|---|
| `date` | A real calendar date in `YYYY-MM-DD` format. Calendar arithmetic uses UTC. |
| `service`, `region` | Nonempty strings. The service name is trimmed. Original casing participates in collision resolution. Region distinguishes observations during normalization. |
| `requests`, `errors` | Nonnegative integers. Errors cannot exceed requests. |
| `p95_ms` | A nonnegative number or null. |
| `cost_usd` | A finite signed amount in cent increments, converted to integer cents. |

Invalid rows are excluded and recorded in the quality report. Missing-service checks assume every service observed in the snapshot is expected daily between the first and last dates. A newly launched or retired service would need a dated inventory for that check to remain accurate.

1. The [launch script](scripts/demo.mjs) prepares the file and dependencies.
2. The [loader](lib/load.ts) reads and caches the normalized snapshot. The [domain functions](lib/usage.ts) validate with Zod, deduplicate rows, resolve attribution, evaluate coverage and calculate reports.
3. The [route handler](app/api/usage/route.ts) serves the report as JSON. The [dashboard](components/dashboard.tsx) consumes it and keeps the service and dates in browser history. The [trend chart](components/chart.tsx) renders the daily series with Recharts. [Responsive CSS](app/globals.css) handles the layout.

</details>

<details>
<summary><strong>Design references considered during planning</strong></summary>

The brief's ten-minute morning review determined the scope. Grafana's guidance on organizing a dashboard around a question informed the opening signal and service drill-down. Google's monitoring guidance informed the use of traffic, errors and latency. The feed contains no saturation measurement. Prometheus's explanation of precomputed quantiles informed the choice to expose daily service p95 only. [Grafana dashboard guidance](https://grafana.com/docs/grafana/latest/visualizations/dashboards/build-dashboards/best-practices/) · [Google SRE monitoring chapter](https://sre.google/sre-book/monitoring-distributed-systems/) · [Prometheus percentile guidance](https://prometheus.io/docs/practices/histograms/)

During scoping, two public engineering exercises provided useful comparisons. Altruistiq asks a candidate to aggregate data behind an API and chart observations with missing periods. TableCheck asks reviewers to consider the user's experience and whether a change can be made safely. For Pulse, those considerations led to visible gaps, a short investigation path and tests for the calculations behind it. [Altruistiq exercise](https://github.com/Altruistiq/aq-fullstack-take-home-assessment) · [TableCheck exercise](https://github.com/TableCheck-Labs/fullstack-swe-takehome/blob/main/README.md)

</details>

## API

```sh
curl 'http://localhost:3000/api/usage?service=search&from=2026-10-24&to=2026-10-30'
```

| Optional query parameter | Accepted value | Default |
|---|---|---|
| `service` | A normalized name from the response's `services` list | All services, including unattributed usage |
| `to` | ISO calendar date within the snapshot | Latest observation date |
| `from` | ISO calendar date within the snapshot, on or before `to` | Same as `to` |

For the example request, the `summary` object contains 1,564,182 requests, 42,156 errors, a `rate` of approximately 2.6951 (percentage units), `cents` of 78,203 and a `count` of seven observations. The response also includes the comparison period's totals, daily series, service rows, the highest-ranked insight, unattributed totals and the full snapshot's quality report. Unknown services and invalid ranges return HTTP 400. An unavailable or unusable snapshot returns HTTP 503.

## Verification

The following commands run the automated checks after the first launch.

```sh
npm test
npm run lint
npm run build
npm run typecheck
```

Seven automated tests use synthetic fixtures. The [domain tests](tests/usage.test.ts) exercise deduplication, signed costs, null latency, conflicting identities, weighted rates, empty input to the rate calculation, date validation and the two-week signal. The [API tests](tests/api.test.ts) check filter results and distinguish input errors from source failures.

The production dashboard was also exercised in desktop and phone-sized Chrome. The walkthrough covered inspection, date presets, a custom single-day range, chart selection, empty search results and the quality panel. A clean-directory launch checked setup. An independent sum of the supplied JSON reproduced the October 30 totals and the full-snapshot reconciliation above.

## What I would change

I would give each upstream service a stable ID and record when it is expected to report. October 19 is the acceptance case. With that inventory, the system could establish which service owns the 588,035 requests and whether to expect a gateway observation that day. Until then, an operator can see exactly how much usage has uncertain attribution.
