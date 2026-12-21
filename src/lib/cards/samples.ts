import type { Card } from "./types.ts";

/**
 * Demo cards for the gallery. The software-development figures are the
 * secondary-research estimates from the product brief; they are labelled as
 * illustrative on every card that uses them.
 */

const ESTIMATE_NOTE = "Illustrative estimates from secondary research, not independently verified industry averages.";

export interface SampleCard {
  id: string;
  card: Card;
}

export const SAMPLE_CARDS: SampleCard[] = [
  {
    id: "software-dev-before-and-now",
    card: {
      version: 1,
      type: "comparison",
      title: "Full-stack software development: before 2022 vs. now",
      subtitle: "Team, time, cost and workflow, before AI-assisted development and in 2026.",
      note: ESTIMATE_NOTE,
      data: {
        beforeLabel: "Before 2022",
        afterLabel: "Now (2026)",
        groups: [
          {
            name: "Team & time",
            rows: [
              { label: "MVP team size", before: "2–5 people", after: "1–2 AI-assisted developers" },
              { label: "Mid-size SaaS team", before: "8–15 people", after: "Smaller teams with AI assistance" },
              { label: "MVP development time", before: "2–4 months", after: "2 days–3 weeks" },
              { label: "Mid-size SaaS time", before: "4–8 months", after: "1–3 months" },
              { label: "Enterprise time", before: "9–18+ months", after: "4–9 months" },
            ],
          },
          {
            name: "Cost",
            rows: [
              { label: "MVP (global)", before: "$25,000–$80,000", after: "$3,000–$12,000" },
              { label: "MVP (South Asia)", before: "$8,000–$25,000", after: "$1,000–$5,000" },
              { label: "Mid-size SaaS (global)", before: "$100,000–$300,000", after: "$25,000–$80,000" },
              { label: "Enterprise (global)", before: "$400,000–$1M+", after: "$150,000–$450,000" },
            ],
          },
          {
            name: "Workflow",
            rows: [
              { label: "Prototyping", before: "Days or weeks in Figma and code", after: "Interactive prototypes in minutes" },
              { label: "Code generation", before: "Mostly manual, with templates", after: "Prompt-based and agent-assisted" },
              { label: "Debugging", before: "Manual inspection, logs, breakpoints", after: "AI agents analyse errors and suggest fixes" },
              { label: "Testing", before: "Slow manual and automated testing", after: "Rapid AI-generated tests, human-validated" },
              { label: "Main bottleneck", before: "Writing the code", after: "Architecture, verification and security" },
            ],
          },
        ],
      },
    },
  },
  {
    id: "key-improvements",
    card: {
      version: 1,
      type: "stats",
      title: "Key improvements with AI-assisted development",
      note: ESTIMATE_NOTE,
      data: {
        tiles: [
          { label: "MVP team size", value: "2–5 → 1–2", caption: "People required" },
          { label: "MVP development time", value: "Days to weeks", caption: "Instead of months" },
          { label: "Global MVP cost", value: "$3K–$12K", caption: "Previously $25K–$80K" },
          { label: "Production quality", value: "AI + human", caption: "Speed with engineering oversight" },
        ],
      },
    },
  },
  {
    id: "development-cost-by-size",
    card: {
      version: 1,
      type: "chart",
      title: "Global development cost by project size",
      subtitle: "Midpoint of each estimated range, in US dollars.",
      note: ESTIMATE_NOTE,
      data: {
        kind: "bar",
        categories: ["MVP", "Mid-size SaaS", "Enterprise"],
        series: [
          { name: "Before 2022", values: [52500, 200000, 700000] },
          { name: "Now (2026)", values: [7500, 52500, 300000] },
        ],
        format: { prefix: "$", compact: true },
      },
    },
  },
  {
    id: "cost-ranges-table",
    card: {
      version: 1,
      type: "table",
      title: "Development cost ranges by region",
      subtitle: "Select a column heading to sort.",
      note: ESTIMATE_NOTE,
      data: {
        searchable: true,
        columns: [
          { key: "project", label: "Project" },
          { key: "region", label: "Region" },
          { key: "beforeMin", label: "Before, from", format: { prefix: "$", compact: true } },
          { key: "beforeMax", label: "Before, to", format: { prefix: "$", compact: true } },
          { key: "nowMin", label: "Now, from", format: { prefix: "$", compact: true } },
          { key: "nowMax", label: "Now, to", format: { prefix: "$", compact: true } },
        ],
        rows: [
          { project: "MVP", region: "Global", beforeMin: 25000, beforeMax: 80000, nowMin: 3000, nowMax: 12000 },
          { project: "MVP", region: "South Asia", beforeMin: 8000, beforeMax: 25000, nowMin: 1000, nowMax: 5000 },
          { project: "Mid-size SaaS", region: "Global", beforeMin: 100000, beforeMax: 300000, nowMin: 25000, nowMax: 80000 },
          { project: "Mid-size SaaS", region: "South Asia", beforeMin: 35000, beforeMax: 100000, nowMin: 8000, nowMax: 30000 },
          { project: "Enterprise", region: "Global", beforeMin: 400000, beforeMax: 1000000, nowMin: 150000, nowMax: 450000 },
          { project: "Enterprise", region: "South Asia", beforeMin: 150000, beforeMax: 400000, nowMin: 50000, nowMax: 150000 },
        ],
      },
    },
  },
  {
    id: "mvp-cost-calculator",
    card: {
      version: 1,
      type: "calculator",
      title: "MVP cost calculator",
      subtitle: "Move the sliders to estimate the cost of building your MVP.",
      note: "A simple estimate: team cost plus AI tool subscriptions. Hosting and other costs are not included.",
      data: {
        inputs: [
          { id: "devs", label: "Developers", min: 1, max: 10, step: 1, default: 2 },
          { id: "rate", label: "Monthly cost per developer", min: 500, max: 15000, step: 250, default: 4000, format: { prefix: "$" } },
          { id: "tools", label: "AI tools per developer, monthly", min: 0, max: 500, step: 10, default: 100, format: { prefix: "$" } },
          { id: "months", label: "Months to build", min: 0.5, max: 12, step: 0.5, default: 2, format: { suffix: " months" } },
        ],
        outputs: [
          { label: "Estimated total cost", formula: "devs * (rate + tools) * months", format: { prefix: "$", decimals: 0 }, primary: true },
          { label: "Monthly spend", formula: "devs * (rate + tools)", format: { prefix: "$", decimals: 0 } },
          { label: "Spent on AI tools", formula: "devs * tools * months", format: { prefix: "$", decimals: 0 } },
        ],
      },
    },
  },
  {
    id: "weekly-views-example",
    card: {
      version: 1,
      type: "chart",
      title: "Example: weekly card views",
      subtitle: "Sample data, made up to demonstrate the line chart.",
      data: {
        kind: "line",
        categories: ["Week 1", "Week 2", "Week 3", "Week 4", "Week 5", "Week 6", "Week 7", "Week 8"],
        series: [
          { name: "From LinkedIn", values: [420, 610, 780, 1020, 1290, 1480, 1710, 1960] },
          { name: "From other sites", values: [180, 250, 270, 320, 340, 390, 410, 440] },
        ],
      },
    },
  },
];

export function findSample(id: string): SampleCard | undefined {
  return SAMPLE_CARDS.find((s) => s.id === id);
}
