import {
  Activity,
  Waypoints,
  TriangleAlert,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import { number, short } from "./chart";
import type { Report } from "../lib/usage";
export function MetricCards({ d }: { d: Report }) {
  return (
    <section className="cards" aria-label="Selected period metrics">
      {(["requests", "errors", "rate"] as const).map((k, i) => {
        const v = d.summary[k],
          old = d.previous?.[k],
          change =
            v != null && old != null && (k === "rate" || old > 0)
              ? k === "rate"
                ? v - old
                : ((v - old) / old) * 100
              : null,
          Icon = [Waypoints, TriangleAlert, Activity][i];
        return (
          <article className="card" key={k}>
            <div className="metricHead">
              <span>{["Total requests", "Total errors", "Error rate"][i]}</span>
              <Icon size={18} />
            </div>
            <strong title={v == null ? "Unavailable" : number(v)}>
              {v === null || !d.summary.count
                ? "—"
                : k === "rate"
                  ? v.toFixed(2) + "%"
                  : v >= 1e6
                    ? short(v)
                    : number(v)}
            </strong>
            <div className="comparison">
              {change === null ? (
                "Prior period unavailable"
              ) : (
                <>
                  <span
                    className={
                      "delta " +
                      (i && change > 0 ? "bad" : i && change < 0 ? "good" : "")
                    }
                  >
                    {change >= 0 ? (
                      <ArrowUp size={12} />
                    ) : (
                      <ArrowDown size={12} />
                    )}{" "}
                    {Math.abs(change).toFixed(k === "rate" ? 2 : 1)}
                    {k === "rate" ? " pp" : "%"}
                  </span>{" "}
                  vs prior {d.from === d.to ? "day" : "period"}
                </>
              )}
            </div>
          </article>
        );
      })}
    </section>
  );
}
