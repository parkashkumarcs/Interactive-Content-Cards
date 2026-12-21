"use client";

import { useId, useRef, useState } from "react";
import type { ComparisonData } from "@/lib/cards/types";

export function ComparisonBody({ data }: { data: ComparisonData }) {
  const [active, setActive] = useState(0);
  const baseId = useId();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const group = data.groups[active] ?? data.groups[0];
  const hasTabs = data.groups.length > 1;

  function onTabKey(e: React.KeyboardEvent, i: number) {
    const last = data.groups.length - 1;
    const next =
      e.key === "ArrowRight" ? (i === last ? 0 : i + 1)
      : e.key === "ArrowLeft" ? (i === 0 ? last : i - 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? last
      : null;
    if (next === null) return;
    e.preventDefault();
    setActive(next);
    tabRefs.current[next]?.focus();
  }

  const table = (
    <table className="icc-compare">
      <thead>
        <tr>
          <td />
          <th scope="col">{data.beforeLabel}</th>
          <th scope="col" className="icc-compare-after">
            {data.afterLabel}
          </th>
        </tr>
      </thead>
      <tbody>
        {group.rows.map((row, i) => (
          <tr key={i}>
            <th scope="row">{row.label}</th>
            <td>{row.before}</td>
            <td className="icc-compare-after">{row.after}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  if (!hasTabs) return table;

  return (
    <div>
      <div className="icc-tabs" role="tablist" aria-label="Comparison groups">
        {data.groups.map((g, i) => (
          <button
            key={i}
            ref={(el) => {
              tabRefs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`${baseId}-tab-${i}`}
            aria-selected={i === active}
            aria-controls={`${baseId}-panel`}
            tabIndex={i === active ? 0 : -1}
            className="icc-tab"
            onClick={() => setActive(i)}
            onKeyDown={(e) => onTabKey(e, i)}
          >
            {g.name}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${baseId}-panel`} aria-labelledby={`${baseId}-tab-${active}`}>
        {table}
      </div>
    </div>
  );
}
