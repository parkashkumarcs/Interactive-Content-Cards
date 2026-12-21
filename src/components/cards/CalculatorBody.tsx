"use client";

import { useId, useMemo, useState } from "react";
import { formatNumber } from "@/lib/cards/format";
import { evaluateFormula, parseFormula } from "@/lib/cards/formula";
import type { CalculatorData } from "@/lib/cards/types";

export function CalculatorBody({ data }: { data: CalculatorData }) {
  const baseId = useId();
  const [values, setValues] = useState<Record<string, number>>(() =>
    Object.fromEntries(data.inputs.map((inp) => [inp.id, inp.default])),
  );

  // Formulas were checked by validateCard; a failed parse here shows "—".
  const parsed = useMemo(() => data.outputs.map((o) => parseFormula(o.formula)), [data.outputs]);
  const results = parsed.map((p) => (p.ok ? evaluateFormula(p.ast, values) : NaN));

  const primaryIndex = data.outputs.findIndex((o) => o.primary);
  const primary = primaryIndex >= 0 ? data.outputs[primaryIndex] : null;

  return (
    <div className="icc-calc">
      <div className="icc-calc-inputs">
        {data.inputs.map((inp) => {
          const id = `${baseId}-${inp.id}`;
          const shown = formatNumber(values[inp.id], inp.format);
          return (
            <div key={inp.id} className="icc-field">
              <div className="icc-field-row">
                <label htmlFor={id}>{inp.label}</label>
                <output htmlFor={id} className="icc-field-value">
                  {shown}
                </output>
              </div>
              <input
                id={id}
                type="range"
                min={inp.min}
                max={inp.max}
                step={inp.step}
                value={values[inp.id]}
                aria-valuetext={shown}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setValues((prev) => ({ ...prev, [inp.id]: v }));
                }}
              />
            </div>
          );
        })}
      </div>

      <div className="icc-calc-results" aria-live="polite">
        {primary && (
          <div className="icc-calc-primary">
            <div className="icc-stat-label">{primary.label}</div>
            <div className="icc-hero">{formatNumber(results[primaryIndex], primary.format)}</div>
          </div>
        )}
        <dl className="icc-calc-list">
          {data.outputs.map((o, i) =>
            i === primaryIndex ? null : (
              <div key={i}>
                <dt>{o.label}</dt>
                <dd>{formatNumber(results[i], o.format)}</dd>
              </div>
            ),
          )}
        </dl>
      </div>
    </div>
  );
}
