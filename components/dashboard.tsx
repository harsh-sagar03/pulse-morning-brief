"use client";
import { MorningSignal } from "./morning-signal";
import { MetricCards } from "./metric-cards";
import { DataQuality } from "./data-quality";
import { useEffect, useRef, useState } from "react";
import {
  Activity,
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  Database,
  Layers3,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Zap,
} from "lucide-react";
import { shift, type Report } from "../lib/usage";
import { Trend, Spark, number, dateLabel, labels, type Measure } from "./chart";
const usd = (c: number) =>
  (c / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
const periodNames = [
  "Latest day",
  "Last 7 days",
  "Last 14 days",
  "Full snapshot",
  "Custom range",
];
function initial() {
  return typeof window === "undefined" ? "" : window.location.search.slice(1);
}
export default function Dashboard() {
  const [query, setQuery] = useState(initial),
    [d, setData] = useState<Report | null>(null),
    [error, setError] = useState(""),
    [settled, setSettled] = useState<string | null>(null);
  const loading = settled !== query;
  const [measure, setMeasure] = useState<Measure>("rate"),
    [search, setSearch] = useState(""),
    [sort, setSort] = useState<
      "errors" | "requests" | "rate" | "cents" | "name"
    >("errors"),
    [asc, setAsc] = useState(false);
  const [range, setRange] = useState(false),
    [start, setStart] = useState(""),
    [end, setEnd] = useState("");
  const quality = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const sync = () => {
      setQuery(initial());
      setRange(false);
    };
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);
  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/api/usage?" + query, { signal: ctrl.signal })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw Error(data.error);
        return data;
      })
      .then((value) => {
        if (!ctrl.signal.aborted) {
          setData(value);
          setError("");
        }
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) setError(e.message);
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setSettled(query);
      });
    return () => ctrl.abort();
  }, [query]);
  function update(params: URLSearchParams) {
    const value = params.toString();
    window.history.pushState(
      {},
      "",
      window.location.pathname + (value ? "?" + value : ""),
    );
    setQuery(value);
    setRange(false);
    setSearch("");
  }
  function selectService(name: string) {
    const p = new URLSearchParams(query);
    if (name) p.set("service", name);
    else p.delete("service");
    update(p);
  }
  function dates(a: string, b: string) {
    const p = new URLSearchParams(query);
    p.set("from", a);
    p.set("to", b);
    update(p);
  }
  function choosePeriod(value: string) {
    if (!d) return;
    if (value === "Custom range") {
      setStart(d.from);
      setEnd(d.to);
      setRange(true);
      return;
    }
    const len = value === "Latest day" ? 1 : value === "Last 7 days" ? 7 : 14;
    dates(
      value === "Full snapshot"
        ? d.min
        : [shift(d.max, 1 - len), d.min].sort()[1],
      d.max,
    );
  }
  function order(k: typeof sort) {
    setAsc(k === sort ? !asc : k === "name");
    setSort(k);
  }
  const period = !d
    ? "Latest day"
    : d.to !== d.max
      ? "Custom range"
      : d.from === d.max
        ? "Latest day"
        : d.from === d.min
          ? "Full snapshot"
          : d.from === shift(d.to, -6)
            ? "Last 7 days"
            : d.from === shift(d.to, -13)
              ? "Last 14 days"
              : "Custom range";
  const m = measure === "p95" && !d?.service ? "rate" : measure;
  const insight = d?.insight;
  const table =
    d?.table
      .filter((r) => r.name.includes(search.toLowerCase().trim()))
      .sort((a, b) => {
        const av = a[sort],
          bv = b[sort];
        if (av === null) return bv === null ? 0 : 1;
        if (bv === null) return -1;
        return (
          (typeof av === "string"
            ? av.localeCompare(String(bv))
            : av - Number(bv)) * (asc ? 1 : -1)
        );
      }) || [];
  return (
    <>
      <header>
        <div className="nav wrap">
          <button
            className="brand"
            aria-label="Pulse overview"
            onClick={() => update(new URLSearchParams())}
          >
            <span className="brandIcon">
              <Activity size={22} />
            </span>
            Pulse
          </button>
          <span className="workspace">Operations workspace</span>
          <button
            className="qualityLink"
            onClick={() => {
              if (quality.current) {
                quality.current.open = true;
                quality.current.scrollIntoView({ behavior: "smooth" });
              }
            }}
          >
            <Database size={15} /> Data quality
          </button>
        </div>
      </header>
      <main className="wrap">
        <div className="heading">
          <div>
            <div className="eyebrow">
              <span className="violetDot" /> OPERATIONS OVERVIEW
            </div>
            <h1>
              Morning brief<span>.</span>
            </h1>
          </div>
          {d && (
            <div className="snapshot">
              <CalendarDays size={16} />
              Data through {dateLabel(d.max)}, {d.max.slice(0, 4)}
            </div>
          )}
        </div>
        {error ? (
          <div className="panel feedback" role="alert">
            {error}{" "}
            <button
              onClick={() => {
                if (!query) window.location.reload();
                else update(new URLSearchParams());
              }}
            >
              Reset and retry
            </button>
          </div>
        ) : !d ? (
          <div className="panel feedback" role="status">
            Loading the operations brief…
          </div>
        ) : (
          <>
            <div className="controls">
              <SlidersHorizontal size={17} />
              <label className="filter">
                <Layers3 size={15} />
                <select
                  aria-label="Service"
                  value={d.service}
                  onChange={(e) => selectService(e.target.value)}
                >
                  <option value="">All services</option>
                  {d.services.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
                <ChevronDown size={13} />
              </label>
              <label className="filter">
                <CalendarDays size={15} />
                <select
                  aria-label="Period"
                  value={range ? "Custom range" : period}
                  onChange={(e) => choosePeriod(e.target.value)}
                >
                  {periodNames.map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
                <ChevronDown size={13} />
              </label>
              {period === "Custom range" && !range && (
                <button onClick={() => choosePeriod("Custom range")}>
                  Edit dates
                </button>
              )}
              {(query || range) && (
                <button
                  className="reset"
                  onClick={() => update(new URLSearchParams())}
                >
                  <RotateCcw size={13} />
                  Reset
                </button>
              )}
              <span className="period">
                {loading
                  ? "Updating…"
                  : dateLabel(d.from) +
                    (d.from !== d.to ? " – " + dateLabel(d.to) : "") +
                    " · " +
                    (d.service || "All services")}
              </span>
            </div>
            {range && (
              <form
                className="custom"
                onSubmit={(e) => {
                  e.preventDefault();
                  dates(start, end);
                }}
              >
                <label>
                  From{" "}
                  <input
                    type="date"
                    required
                    min={d.min}
                    max={end}
                    value={start}
                    onChange={(e) => setStart(e.target.value)}
                  />
                </label>
                <label>
                  To{" "}
                  <input
                    required
                    type="date"
                    min={start}
                    max={d.max}
                    value={end}
                    onChange={(e) => setEnd(e.target.value)}
                  />
                </label>
                <button>Apply range</button>
              </form>
            )}
            <MorningSignal d={d} selectService={selectService} />
            <MetricCards d={d} />
            <section className="panel trendPanel">
              <div className="panelHead">
                <div>
                  <div className="eyebrow">
                    <ChartNoAxesCombined size={13} /> PERFORMANCE
                  </div>
                  <h2>Service trends</h2>
                  <p>
                    {dateLabel(d.min)} – {dateLabel(d.to)} · Daily observations
                  </p>
                </div>
                <label className="filter">
                  <select
                    aria-label="Chart metric"
                    value={m}
                    onChange={(e) => setMeasure(e.target.value as Measure)}
                  >
                    {Object.entries(labels)
                      .filter(([k]) => k !== "p95" || d.service)
                      .map(([k, v]) => (
                        <option value={k} key={k}>
                          {v}
                        </option>
                      ))}
                  </select>
                  <ChevronDown size={13} />
                </label>
              </div>
              <div className="legend">
                {d.focus && (
                  <span>
                    <i />
                    {d.focus}
                  </span>
                )}
                {m !== "p95" && (
                  <span>
                    <i className="dash" />
                    All services
                  </span>
                )}
              </div>
              <Trend d={d} m={m} />
            </section>
            <section className="panel">
              <div className="panelHead">
                <div>
                  <div className="eyebrow">
                    <Layers3 size={13} /> SERVICE DETAIL
                  </div>
                  <h2>Service breakdown</h2>
                </div>
                <label className="search">
                  <Search size={15} />
                  <input
                    placeholder="Find a service"
                    aria-label="Find a service"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </label>
              </div>
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      {(
                        [
                          ["name", "Service"],
                          ["requests", "Requests"],
                          ["errors", "Errors"],
                          ["rate", "Error rate"],
                          ["cents", "Net cost"],
                        ] as const
                      ).map(([k, title]) => (
                        <th
                          key={k}
                          aria-sort={
                            sort === k
                              ? asc
                                ? "ascending"
                                : "descending"
                              : "none"
                          }
                        >
                          <button onClick={() => order(k)}>
                            {title} {sort === k ? (asc ? "↑" : "↓") : ""}
                          </button>
                        </th>
                      ))}
                      <th>End-day p95</th>
                      <th>10-day trend</th>
                    </tr>
                  </thead>
                  <tbody>
                    {table.map((r) => (
                      <tr key={r.name}>
                        <td>
                          <button
                            className="svc"
                            onClick={() => selectService(r.name)}
                          >
                            <span className="svcIcon">
                              {r.name === insight?.name ? (
                                <Zap size={16} />
                              ) : (
                                <Layers3 size={15} />
                              )}
                            </span>
                            <span>
                              {r.name}
                              <small>{r.region || "Missing observation"}</small>
                            </span>
                          </button>
                        </td>
                        <td>{r.count ? number(r.requests) : "—"}</td>
                        <td>{r.count ? number(r.errors) : "—"}</td>
                        <td>
                          {r.rate?.toFixed(2) ?? "—"}
                          {r.rate !== null ? "%" : ""}
                        </td>
                        <td>{r.count ? usd(r.cents) : "—"}</td>
                        <td>{r.p95 === null ? "—" : number(r.p95) + " ms"}</td>
                        <td>
                          <Spark values={r.trend} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!table.length && (
                <p className="note">No services match “{search}”.</p>
              )}
              {d.unattributed.count > 0 && (
                <p className="note">
                  Fleet totals include {number(d.unattributed.requests)}{" "}
                  unattributed requests, {number(d.unattributed.errors)} errors
                  and {usd(d.unattributed.cents)} net cost.
                </p>
              )}
            </section>
            <DataQuality d={d} quality={quality} />
            <footer>
              <span>
                <Activity size={15} />
                Pulse
              </span>
              <span>
                <Check size={14} /> Snapshot through {dateLabel(d.max)}
              </span>
            </footer>
          </>
        )}
      </main>
    </>
  );
}
