import { Database, ChevronDown, CircleAlert } from "lucide-react";
import type { Report } from "../lib/usage";
export function DataQuality({
  d,
  quality,
}: {
  d: Report;
  quality: React.RefObject<HTMLDetailsElement | null>;
}) {
  return (
    <details className="panel quality" ref={quality}>
      <summary>
        <Database size={19} />
        <b>Data quality</b>
        <span>{d.quality.issues.length} observations to review</span>
        <ChevronDown size={16} />
      </summary>
      <p>
        {d.quality.raw} source records · {d.quality.unique} unique ·{" "}
        {d.quality.attributed} attributed to a service. Issues cover the full
        snapshot.
      </p>
      {d.quality.issues.map((item, i) => (
        <div className="issue" key={i}>
          <CircleAlert size={15} />
          <div>
            <b>
              {item.date} · {item.service}
            </b>
            <p>{item.detail}</p>
          </div>
        </div>
      ))}
    </details>
  );
}
