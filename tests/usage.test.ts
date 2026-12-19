import { describe, it, expect } from "vitest";
import { normalize, metrics, report, shift } from "../lib/usage";
const base = {
  date: "2026-01-01",
  service: "catalog",
  region: "west",
  requests: 1000,
  errors: 5,
  p95_ms: 95,
  cost_usd: 0.16,
};
function query(records: unknown[], params = "") {
  return report(normalize(records), new URLSearchParams(params));
}
describe("snapshot calculations", () => {
  it("counts duplicate rows once and keeps signed costs and missing latency", () => {
    const row = { ...base, cost_usd: -1.23, p95_ms: null };
    const r = query([row, row]);
    expect(r.summary).toMatchObject({ requests: 1000, cents: -123, count: 1 });
    expect(r.table[0].p95).toBeNull();
    expect(r.quality.issues).toHaveLength(3);
  });
  it("keeps a conflicting alias in fleet totals and identifies a missing service day", () => {
    const records = [
      base,
      { ...base, service: "Catalog", requests: 9000 },
      { ...base, date: "2026-01-02" },
      { ...base, date: "2026-01-02", service: "edge" },
    ];
    const r = query(records, "from=2026-01-01&to=2026-01-01");
    expect(r.summary.requests).toBe(10000);
    expect(r.unattributed.requests).toBe(9000);
    expect(r.table.find((s) => s.name === "edge")?.count).toBe(0);
    expect(
      query(records, "service=catalog&from=2026-01-01&to=2026-01-01").summary
        .requests,
    ).toBe(1000);
  });
  it("weights rates by requests and handles zero traffic", () => {
    expect(
      query([base, { ...base, service: "edge", requests: 100, errors: 50 }])
        .summary.rate,
    ).toBe(5);
    expect(metrics([]).rate).toBeNull();
  });
  it("ranks a deterioration by additional errors only with full coverage", () => {
    const records = Array.from({ length: 14 }, (_, i) => ({
      ...base,
      date: shift(base.date, i),
      errors: i < 7 ? 5 : 55,
    }));
    expect(query(records).insight).toMatchObject({
      name: "catalog",
      excess: 350,
    });
    expect(query(records.slice(1)).insight).toBeNull();
    expect(query(records.map((r) => ({ ...r, errors: 5 }))).insight).toBeNull();
  });
  it("rejects invalid dates, reversed ranges and unknown services", () => {
    for (const params of [
      "to=2026-02-31",
      "service=x",
      "from=2026-01-02&to=2026-01-01",
    ])
      expect(() => query([base], params)).toThrow(RangeError);
  });
});
