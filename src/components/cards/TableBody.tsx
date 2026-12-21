"use client";

import { useMemo, useState } from "react";
import { formatNumber } from "@/lib/cards/format";
import type { CellValue, TableColumn, TableData } from "@/lib/cards/types";

type SortState = { key: string; dir: "asc" | "desc" } | null;

function compareCells(a: CellValue, b: CellValue): number {
  // Empty cells always sort last, whatever the direction (handled by the caller).
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), "en", { numeric: true, sensitivity: "base" });
}

function cellText(value: CellValue, col: TableColumn): string {
  if (value === null) return "";
  return typeof value === "number" ? formatNumber(value, col.format) : value;
}

export function TableBody({ data }: { data: TableData }) {
  const [sort, setSort] = useState<SortState>(null);
  const [query, setQuery] = useState("");

  const numericColumns = useMemo(
    () => new Set(data.columns.filter((c) => data.rows.some((r) => typeof r[c.key] === "number")).map((c) => c.key)),
    [data],
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    let out = q
      ? data.rows.filter((r) => data.columns.some((c) => cellText(r[c.key], c).toLowerCase().includes(q)))
      : data.rows;
    if (sort) {
      const { key, dir } = sort;
      out = [...out].sort((a, b) => {
        const av = a[key];
        const bv = b[key];
        if (av === null || bv === null) return av === bv ? 0 : av === null ? 1 : -1;
        const c = compareCells(av, bv);
        return dir === "asc" ? c : -c;
      });
    }
    return out;
  }, [data, query, sort]);

  function toggleSort(key: string) {
    setSort((s) =>
      s?.key !== key ? { key, dir: numericColumns.has(key) ? "desc" : "asc" }
      : s.dir === "asc" ? { key, dir: "desc" }
      : { key, dir: "asc" },
    );
  }

  return (
    <div>
      {data.searchable && (
        <div className="icc-table-tools">
          <input
            type="search"
            className="icc-search"
            placeholder="Search"
            aria-label="Search the table"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <span className="icc-muted" aria-live="polite">
            {rows.length === data.rows.length ? `${rows.length} rows` : `${rows.length} of ${data.rows.length} rows`}
          </span>
        </div>
      )}
      <div className="icc-table-scroll">
        <table className="icc-table">
          <thead>
            <tr>
              {data.columns.map((col) => {
                const right = (col.align ?? (numericColumns.has(col.key) ? "right" : "left")) === "right";
                const sorted = sort?.key === col.key ? sort.dir : null;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    className={right ? "icc-num" : undefined}
                    aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : "none"}
                  >
                    <button type="button" className="icc-sort" onClick={() => toggleSort(col.key)}>
                      {col.label}
                      <span className="icc-sort-mark" aria-hidden="true">
                        {sorted === "asc" ? "▲" : sorted === "desc" ? "▼" : ""}
                      </span>
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i}>
                {data.columns.map((col) => {
                  const right = (col.align ?? (numericColumns.has(col.key) ? "right" : "left")) === "right";
                  return (
                    <td key={col.key} className={right ? "icc-num" : undefined}>
                      {cellText(row[col.key], col)}
                    </td>
                  );
                })}
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={data.columns.length} className="icc-muted">
                  No rows match “{query}”.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
