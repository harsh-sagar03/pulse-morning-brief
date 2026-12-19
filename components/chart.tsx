"use client";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import type { Report } from "../lib/usage";
export const number = (v: number) => v.toLocaleString("en-US");
export const short = (v: number) =>
  Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(v);
export const dateLabel = (s: string) =>
  new Date(s + "T12:00:00Z").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
export type Measure = "rate" | "requests" | "errors" | "cents" | "p95";
export const labels = {
  rate: "Error rate",
  requests: "Requests",
  errors: "Errors",
  cents: "Net cost",
  p95: "Daily p95",
};
function format(v: number, m: Measure) {
  return m === "rate"
    ? v.toFixed(2) + "%"
    : m === "p95"
      ? number(v) + " ms"
      : m === "cents"
        ? "$" + number(v / 100)
        : number(v);
}
export function Trend({ d, m }: { d: Report; m: Measure }) {
  const data = d.series.map((p) => ({
    date: p.date,
    fleet: m === "p95" ? null : p.fleet?.[m],
    focus: m === "p95" ? p.p95 : p.focus?.[m],
  }));
  return (
    <div
      className="chart"
      role="img"
      aria-label={labels[m] + " history through " + d.to}
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ left: 0, right: 18, top: 12, bottom: 4 }}
        >
          <CartesianGrid
            stroke="#e8e7ee"
            vertical={false}
            strokeDasharray="3 4"
          />
          <XAxis
            dataKey="date"
            tickFormatter={dateLabel}
            minTickGap={40}
            tickMargin={12}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            width={54}
            tickFormatter={(v) =>
              m === "rate"
                ? v + "%"
                : m === "cents"
                  ? "$" + short(v / 100)
                  : short(v)
            }
            axisLine={false}
            tickLine={false}
            tickMargin={9}
          />
          <Tooltip
            labelFormatter={(v) => dateLabel(String(v))}
            formatter={(v) => format(Number(v), m)}
            contentStyle={{
              borderRadius: 10,
              border: "1px solid #dedbe8",
              fontSize: 12,
            }}
          />
          {m !== "p95" && (
            <Line
              dataKey="fleet"
              name="All services"
              stroke="#537681"
              strokeDasharray="5 4"
              strokeWidth={2}
              dot={data.length === 1}
              isAnimationActive={false}
            />
          )}
          {d.focus && (
            <Line
              dataKey="focus"
              name={d.focus}
              stroke="#7945d7"
              strokeWidth={3}
              dot={data.length === 1}
              activeDot={{ r: 5 }}
              isAnimationActive={false}
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
export function Spark({ values }: { values: (number | null)[] }) {
  const valid = values.filter((v) => v !== null);
  if (!valid.length) return <>—</>;
  const high = Math.max(...valid),
    low = Math.min(...valid);
  let path = "";
  values.forEach((v, i) => {
    if (v !== null)
      path +=
        (i && values[i - 1] !== null ? " L" : " M") +
        (2 + (i * 74) / Math.max(1, values.length - 1)) +
        "," +
        (23 - ((v - low) * 19) / (high - low || 1));
  });
  return (
    <svg
      className="spark"
      viewBox="0 0 78 28"
      aria-label="Recent error rate trend"
      role="img"
    >
      <path
        d={path}
        stroke="currentColor"
        strokeWidth="2"
        fill="none"
        strokeLinejoin="round"
      />
    </svg>
  );
}
