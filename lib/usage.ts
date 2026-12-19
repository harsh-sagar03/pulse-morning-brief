import { z } from "zod";
export const validDay = (v: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  !Number.isNaN(Date.parse(v)) &&
  new Date(v).toISOString().slice(0, 10) === v;
export function shift(day: string, by: number) {
  return new Date(Date.parse(day) + by * 86400000).toISOString().slice(0, 10);
}
const record = z
  .object({
    date: z.string().refine(validDay),
    service: z.string().trim().min(1),
    region: z.string().min(1),
    requests: z.number().int().nonnegative(),
    errors: z.number().int().nonnegative(),
    p95_ms: z.number().nonnegative().nullable(),
    cost_usd: z.number().finite().multipleOf(0.01),
  })
  .refine((r) => r.errors <= r.requests);
type Raw = z.infer<typeof record>;
export type Row = Omit<Raw, "cost_usd"> & {
  cents: number;
  attributed: boolean;
};
type Issue = { date: string; service: string; detail: string };
export function normalize(raw: unknown) {
  if (!Array.isArray(raw))
    throw Error("Expected a list of usage observations.");
  const issues: Issue[] = [];
  const unique: Raw[] = [];
  const seen = new Set<string>();
  const counts = new Map<string, number>();
  for (const [i, v] of raw.entries()) {
    const parsed = record.safeParse(v);
    if (!parsed.success) {
      issues.push({
        date: "",
        service: "Record " + (i + 1),
        detail: "Invalid fields. Excluded from calculations.",
      });
      continue;
    }
    const r = parsed.data;
    const key = JSON.stringify(r);
    if (seen.has(key)) {
      issues.push({ ...r, detail: "Exact duplicate. Counted once." });
      continue;
    }
    seen.add(key);
    unique.push(r);
    counts.set(r.service, (counts.get(r.service) || 0) + 1);
  }
  const groups = Map.groupBy(unique, (r) =>
    JSON.stringify([r.date, r.region, r.service.toLowerCase()]),
  );
  const rows: Row[] = unique.map((r) => {
    const service = r.service.toLowerCase();
    const peers = groups.get(JSON.stringify([r.date, r.region, service]))!;
    // Prefer the uniquely most frequent spelling only when the daily identity collides.
    const attributed =
      peers.length === 1 ||
      peers.every(
        (p) => p === r || counts.get(p.service)! < counts.get(r.service)!,
      );
    if (!attributed)
      issues.push({
        ...r,
        detail:
          "Conflicting service identity. Included in fleet totals as unattributed.",
      });
    if (r.p95_ms === null)
      issues.push({ ...r, detail: "Missing latency. Other metrics retained." });
    if (r.cost_usd < 0)
      issues.push({
        ...r,
        detail: "Negative reported cost. Signed amount retained.",
      });
    return {
      service,
      region: r.region,
      date: r.date,
      requests: r.requests,
      errors: r.errors,
      p95_ms: r.p95_ms,
      cents: Math.round(r.cost_usd * 100),
      attributed,
    };
  });
  if (!rows.length) throw Error("The dataset contains no usable observations.");
  const days = [...new Set(rows.map((r) => r.date))].sort(),
    services = [...new Set(rows.map((r) => r.service))].sort();
  for (const service of services)
    for (let date = days[0]; date <= days.at(-1)!; date = shift(date, 1)) {
      if (
        !rows.some(
          (r) => r.attributed && r.service === service && r.date === date,
        )
      )
        issues.push({
          date,
          service,
          detail: "Missing service observation. Shown as a gap.",
        });
    }
  return {
    rows,
    services,
    min: days[0],
    max: days.at(-1)!,
    issues: issues
      .sort((a, b) => a.date.localeCompare(b.date))
      .map(({ date, service, detail }) => ({ date, service, detail })),
    rawCount: raw.length,
  };
}
export function metrics(rows: Row[]) {
  const requests = rows.reduce((a, r) => a + r.requests, 0),
    errors = rows.reduce((a, r) => a + r.errors, 0);
  return {
    requests,
    errors,
    rate: requests ? (100 * errors) / requests : null,
    cents: rows.reduce((a, r) => a + r.cents, 0),
    count: rows.length,
  };
}
export type Dataset = ReturnType<typeof normalize>;
export function report(data: Dataset, params: URLSearchParams) {
  const service = params.get("service") || "",
    to = params.get("to") ?? data.max,
    from = params.get("from") ?? to;
  if (service && !data.services.includes(service))
    throw RangeError("Unknown service.");
  if (
    ![from, to].every(validDay) ||
    from > to ||
    from < data.min ||
    to > data.max
  )
    throw RangeError("Choose a date range inside the snapshot.");
  const days = Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1;
  const window = (name: string, start: string, end: string) =>
    data.rows.filter(
      (r) =>
        (!name || (r.attributed && r.service === name)) &&
        r.date >= start &&
        r.date <= end,
    );
  const selected = window(service, from, to),
    previous = window(service, shift(from, -days), shift(from, -1));
  const covered = (rows: Row[], n: number) =>
    new Set(rows.map((r) => r.date)).size === n;
  // A fleet comparison requires every named service on each day.
  const completePeriod = (rows: Row[]) =>
    service
      ? covered(rows, days)
      : data.services.every((name) =>
          covered(
            rows.filter((r) => r.attributed && r.service === name),
            days,
          ),
        );
  const insight =
    data.services
      .filter((s) => !service || s === service)
      .map((name) => {
        const current = window(name, shift(to, -6), to),
          past = window(name, shift(to, -13), shift(to, -7)),
          c = metrics(current),
          p = metrics(past);
        if (
          !covered(current, 7) ||
          !covered(past, 7) ||
          c.rate === null ||
          p.rate === null ||
          c.rate - p.rate < 0.25
        )
          return null;
        const excess = Math.round(c.errors - (c.requests * p.rate) / 100);
        if (excess < 100) return null;
        const today = metrics(window(name, to, to)),
          fleet = metrics(window("", to, to));
        return {
          name,
          excess,
          current: c.rate,
          previous: p.rate,
          errorShare: fleet.errors ? (100 * today.errors) / fleet.errors : 0,
          trafficShare: fleet.requests
            ? (100 * today.requests) / fleet.requests
            : 0,
        };
      })
      .filter((i) => i !== null)
      .sort((a, b) => b.excess - a.excess)[0] ?? null;
  const focus = service || insight?.name || "";
  const series: {
    date: string;
    fleet: ReturnType<typeof metrics> | null;
    focus: ReturnType<typeof metrics> | null;
    p95: number | null;
  }[] = [];
  for (let date = data.min; date <= to; date = shift(date, 1)) {
    const all = metrics(window("", date, date)),
      ss = window(focus, date, date),
      m = metrics(ss);
    series.push({
      date,
      fleet: all.count ? all : null,
      focus: focus && m.count ? m : null,
      p95: focus && ss.length === 1 ? ss[0].p95_ms : null,
    });
  }
  const table = (service ? [service] : data.services)
    .map((name) => {
      const rows = window(name, from, to),
        end = rows.filter((r) => r.date === to);
      return {
        name,
        region: [...new Set(rows.map((r) => r.region))].join(", "),
        ...metrics(rows),
        p95: end.length === 1 ? end[0].p95_ms : null,
        trend: series
          .slice(-10)
          .map((point) => metrics(window(name, point.date, point.date)).rate),
      };
    })
    .sort((a, b) => b.errors - a.errors);
  return {
    from,
    to,
    min: data.min,
    max: data.max,
    service,
    services: data.services,
    summary: metrics(selected),
    previous:
      completePeriod(previous) && completePeriod(selected)
        ? metrics(previous)
        : null,
    insight,
    series,
    focus,
    table,
    unattributed: metrics(selected.filter((r) => !r.attributed)),
    quality: {
      raw: data.rawCount,
      unique: data.rows.length,
      attributed: data.rows.filter((r) => r.attributed).length,
      issues: data.issues,
    },
  };
}
export type Report = ReturnType<typeof report>;
