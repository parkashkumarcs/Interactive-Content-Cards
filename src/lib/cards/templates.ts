import type { Card, CardType } from "./types.ts";

/** The content a new card starts with, so the editor never opens empty. */
export function starterCard(type: CardType): Card {
  switch (type) {
    case "table":
      return {
        version: 1,
        type,
        title: "Untitled table",
        data: {
          columns: [
            { key: "c0", label: "Item" },
            { key: "c1", label: "Value", format: { prefix: "$" } },
          ],
          rows: [
            { c0: "First item", c1: 1200 },
            { c0: "Second item", c1: 800 },
          ],
        },
      };
    case "chart":
      return {
        version: 1,
        type,
        title: "Untitled chart",
        data: {
          kind: "bar",
          categories: ["Q1", "Q2", "Q3", "Q4"],
          series: [{ name: "Revenue", values: [120, 150, 170, 210] }],
        },
      };
    case "comparison":
      return {
        version: 1,
        type,
        title: "Untitled comparison",
        data: {
          beforeLabel: "Before",
          afterLabel: "After",
          groups: [
            {
              name: "Overview",
              rows: [
                { label: "Time", before: "3 months", after: "2 weeks" },
                { label: "Cost", before: "$25,000", after: "$5,000" },
              ],
            },
          ],
        },
      };
    case "stats":
      return {
        version: 1,
        type,
        title: "Untitled key numbers",
        data: {
          tiles: [
            { label: "Customers", value: "1,280", caption: "Up from 940" },
            { label: "Response time", value: "2 hours", caption: "Average" },
          ],
        },
      };
    case "calculator":
      return {
        version: 1,
        type,
        title: "Untitled calculator",
        data: {
          inputs: [
            { id: "price", label: "Price", min: 0, max: 1000, step: 10, default: 100, format: { prefix: "$" } },
            { id: "quantity", label: "Quantity", min: 1, max: 100, step: 1, default: 10 },
          ],
          outputs: [{ label: "Total", formula: "price * quantity", format: { prefix: "$" }, primary: true }],
        },
      };
  }
}

export const CARD_TYPE_LABELS: Record<CardType, string> = {
  table: "Table",
  chart: "Chart",
  comparison: "Comparison",
  stats: "Key numbers",
  calculator: "Calculator",
};
