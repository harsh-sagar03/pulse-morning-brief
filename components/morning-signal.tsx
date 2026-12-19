import { Activity, Radio, ArrowRight } from "lucide-react";
import { dateLabel } from "./chart";
import type { Report } from "../lib/usage";
export function MorningSignal({
  d,
  selectService,
}: {
  d: Report;
  selectService: (name: string) => void;
}) {
  const insight = d.insight;
  return (
    <section className="brief">
      <div className="orb" />
      <div className="briefBody">
        <div className="signal">
          <Radio size={15} /> MORNING SIGNAL
        </div>
        <h2>
          {insight ? "Investigate " + insight.name : "No deterioration flagged"}
        </h2>
        <p>
          {insight ? (
            <>
              <b>{insight.errorShare.toFixed(1)}%</b> of errors came from{" "}
              {insight.name} on {dateLabel(d.to)}, across{" "}
              <b>{insight.trafficShare.toFixed(1)}%</b> of traffic. Its weekly
              error rate rose from {insight.previous.toFixed(2)}% to{" "}
              {insight.current.toFixed(2)}%.
            </>
          ) : (
            "No service in this view met the weekly deterioration threshold with two complete weeks of observations."
          )}
        </p>
        {insight && !d.service && (
          <button
            className="investigate"
            onClick={() => selectService(insight.name)}
          >
            Inspect service <ArrowRight size={15} />
          </button>
        )}
      </div>
      <Activity className="bigPulse" aria-hidden="true" strokeWidth={1} />
    </section>
  );
}
