"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { publishCardAction, saveCardAction, unpublishCardAction, type ActionResult } from "@/app/actions/cards";
import { CardView } from "@/components/cards/CardView";
import {
  chartToGrid,
  comparisonToGrid,
  gridToChart,
  gridToComparison,
  gridToStats,
  gridToTable,
  parseGrid,
  statsToGrid,
  tableToGrid,
  type GridResult,
} from "@/lib/cards/grid";
import { CARD_TYPE_LABELS } from "@/lib/cards/templates";
import type { Card, ChartData } from "@/lib/cards/types";
import { validateCard } from "@/lib/cards/validate";
import type { CardStatus } from "@/lib/data/cards";

type Mode = "grid" | "json";

interface Meta {
  title: string;
  subtitle: string;
  source: string;
  note: string;
}

interface EditorState {
  meta: Meta;
  chartKind: ChartData["kind"];
  mode: Mode;
  text: string;
  /** The current card if everything is valid, otherwise null. */
  card: Card | null;
  errors: string[];
  /** The last valid card, shown while the input has errors. */
  preview: Card;
}

const PASTE_HINTS: Record<Exclude<Card["type"], "calculator">, string> = {
  table: "First row: column headings. Numbers such as 1,250 or $25,000 are detected, so their columns sort as numbers.",
  chart: "First column: categories (e.g. Q1, Q2). Each further column is one series of numbers, with its name in the first row.",
  comparison:
    "First row: Item, before heading, after heading. A row with only its first cell filled starts a new tab.",
  stats: "First row: Label, Value, Caption. One row per tile.",
};

function dataToText(card: Card, mode: Mode): string {
  if (mode === "json" || card.type === "calculator") return JSON.stringify(card.data, null, 2);
  switch (card.type) {
    case "table":
      return tableToGrid(card.data);
    case "chart":
      return chartToGrid(card.data);
    case "comparison":
      return comparisonToGrid(card.data);
    case "stats":
      return statsToGrid(card.data);
  }
}

function buildCard(type: Card["type"], meta: Meta, chartKind: ChartData["kind"], mode: Mode, text: string) {
  let data: unknown;
  if (mode === "json" || type === "calculator") {
    try {
      data = JSON.parse(text);
    } catch (err) {
      return { card: null, errors: [`Data is not valid JSON: ${(err as Error).message}`] };
    }
  } else {
    const grid = parseGrid(text);
    const result: GridResult<unknown> =
      type === "table" ? gridToTable(grid)
      : type === "chart" ? gridToChart(grid, chartKind)
      : type === "comparison" ? gridToComparison(grid)
      : gridToStats(grid);
    if (!result.ok) return { card: null, errors: [result.error] };
    data = result.data;
  }
  if (type === "chart" && typeof data === "object" && data !== null) {
    data = { ...data, kind: chartKind };
  }
  const result = validateCard({
    version: 1,
    type,
    title: meta.title,
    subtitle: meta.subtitle,
    source: meta.source,
    note: meta.note,
    data,
  });
  return result.ok ? { card: result.card, errors: [] } : { card: null, errors: result.errors };
}

export function Editor(props: {
  id: string;
  initial: Card;
  initialStatus: CardStatus;
  initialSlug: string | null;
  initialPublished: Card | null;
  siteUrl: string;
}) {
  const { id, initial, siteUrl } = props;
  const type = initial.type;

  const [state, setState] = useState<EditorState>(() => {
    const mode: Mode = type === "calculator" ? "json" : "grid";
    return {
      meta: {
        title: initial.title,
        subtitle: initial.subtitle ?? "",
        source: initial.source ?? "",
        note: initial.note ?? "",
      },
      chartKind: initial.type === "chart" ? initial.data.kind : "bar",
      mode,
      text: dataToText(initial, mode),
      card: initial,
      errors: [],
      preview: initial,
    };
  });
  const [saved, setSaved] = useState(() => JSON.stringify(initial));
  const [published, setPublished] = useState(() =>
    props.initialPublished ? JSON.stringify(props.initialPublished) : null,
  );
  const [status, setStatus] = useState<CardStatus>(props.initialStatus);
  const [slug, setSlug] = useState(props.initialSlug);
  const [previewRound, setPreviewRound] = useState(0);
  const [serverErrors, setServerErrors] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  const current = state.card ? JSON.stringify(state.card) : null;
  const dirty = current !== saved;
  const publicOutdated = status === "published" && current !== null && current !== published;
  const publicUrl = slug ? `${siteUrl}/c/${slug}` : null;

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function update(patch: Partial<Pick<EditorState, "meta" | "chartKind" | "mode" | "text">>) {
    setMessage("");
    setState((prev) => {
      const next = { ...prev, ...patch };
      const built = buildCard(type, next.meta, next.chartKind, next.mode, next.text);
      return { ...next, card: built.card, errors: built.errors, preview: built.card ?? prev.preview };
    });
  }

  function setMeta(field: keyof Meta, value: string) {
    update({ meta: { ...state.meta, [field]: value } });
  }

  function switchMode(mode: Mode) {
    if (!state.card) return;
    update({ mode, text: dataToText(state.card, mode) });
  }

  function run(action: () => Promise<ActionResult>, onOk: (r: Extract<ActionResult, { ok: true }>) => void) {
    setServerErrors([]);
    setMessage("");
    startTransition(async () => {
      const result = await action();
      if (result.ok) onOk(result);
      else setServerErrors(result.errors);
    });
  }

  function save() {
    if (!state.card || !current) return;
    const card = state.card;
    run(
      () => saveCardAction(id, card),
      () => {
        setSaved(current);
        setMessage("Saved.");
      },
    );
  }

  function publish() {
    if (!state.card || !current) return;
    const card = state.card;
    run(
      () => publishCardAction(id, card),
      (r) => {
        setSaved(current);
        setPublished(current);
        setStatus("published");
        if (r.slug) setSlug(r.slug);
        setPreviewRound((n) => n + 1);
        setMessage("Published. The link below now shows this version.");
      },
    );
  }

  function unpublish() {
    if (!window.confirm("Take this card offline? Its link will show “not found” until you publish again.")) return;
    run(
      () => unpublishCardAction(id),
      () => {
        setStatus("draft");
        setMessage("The public link is offline.");
      },
    );
  }

  async function copyLink() {
    if (!publicUrl) return;
    try {
      await navigator.clipboard.writeText(publicUrl);
      setMessage("Link copied.");
    } catch {
      setMessage("Could not copy. Select the link and copy it instead.");
    }
  }

  const canSubmit = state.card !== null && !pending;
  const usesGrid = type !== "calculator";

  return (
    <div className="editor">
      <div className="editor-form">
        <div className="editor-top">
          <Link href="/dashboard">← My cards</Link>
          <span className="pill">{CARD_TYPE_LABELS[type]}</span>
          <span className={status === "published" ? "pill pill-live" : "pill"}>
            {status === "published" ? "Published" : "Draft"}
          </span>
        </div>

        <label className="form-label" htmlFor="title">
          Title
        </label>
        <input
          id="title"
          className="input"
          value={state.meta.title}
          maxLength={120}
          onChange={(e) => setMeta("title", e.target.value)}
        />

        <label className="form-label" htmlFor="subtitle">
          Subtitle <span className="icc-muted">(optional)</span>
        </label>
        <input
          id="subtitle"
          className="input"
          value={state.meta.subtitle}
          maxLength={280}
          onChange={(e) => setMeta("subtitle", e.target.value)}
        />

        {type === "chart" && (
          <fieldset className="form-fieldset">
            <legend className="form-label">Chart type</legend>
            {(["bar", "line"] as const).map((kind) => (
              <label key={kind} className="radio">
                <input
                  type="radio"
                  name="chartKind"
                  value={kind}
                  checked={state.chartKind === kind}
                  onChange={() => update({ chartKind: kind })}
                />
                {kind === "bar" ? "Bars" : "Line"}
              </label>
            ))}
          </fieldset>
        )}

        <div className="editor-data-head">
          <label className="form-label" htmlFor="data">
            Data
          </label>
          {usesGrid && (
            <div className="segmented" role="group" aria-label="Data format">
              <button
                type="button"
                aria-pressed={state.mode === "grid"}
                disabled={!state.card && state.mode !== "grid"}
                onClick={() => switchMode("grid")}
              >
                Spreadsheet
              </button>
              <button
                type="button"
                aria-pressed={state.mode === "json"}
                disabled={!state.card && state.mode !== "json"}
                onClick={() => switchMode("json")}
              >
                JSON
              </button>
            </div>
          )}
        </div>
        <p className="form-hint">
          {usesGrid && state.mode === "grid"
            ? `Paste cells from Excel or Google Sheets. ${PASTE_HINTS[type as keyof typeof PASTE_HINTS]}`
            : type === "calculator"
              ? "Inputs are sliders; outputs are formulas over input ids using + − × ÷ ( ) and min, max, round."
              : "Edit the card data directly. It is checked as you type."}
        </p>
        <textarea
          id="data"
          className="input textarea"
          spellCheck={false}
          value={state.text}
          rows={14}
          onChange={(e) => update({ text: e.target.value })}
          aria-invalid={state.errors.length > 0}
          aria-describedby={state.errors.length ? "data-errors" : undefined}
        />

        {state.errors.length > 0 && (
          <div id="data-errors" className="form-error" role="alert">
            <p>Fix these to save. The preview shows the last valid version.</p>
            <ul>
              {state.errors.slice(0, 8).map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          </div>
        )}

        <label className="form-label" htmlFor="source">
          Source <span className="icc-muted">(optional)</span>
        </label>
        <input
          id="source"
          className="input"
          value={state.meta.source}
          maxLength={500}
          onChange={(e) => setMeta("source", e.target.value)}
        />

        <label className="form-label" htmlFor="note">
          Note <span className="icc-muted">(optional, e.g. “Estimates”)</span>
        </label>
        <input
          id="note"
          className="input"
          value={state.meta.note}
          maxLength={500}
          onChange={(e) => setMeta("note", e.target.value)}
        />

        <div className="editor-actions">
          <button type="button" className="button" disabled={!canSubmit || !dirty} onClick={save}>
            {dirty ? "Save draft" : "Saved"}
          </button>
          <button
            type="button"
            className="button button-primary"
            disabled={!canSubmit || (status === "published" && !publicOutdated)}
            onClick={publish}
          >
            {status === "published" ? (publicOutdated ? "Update public link" : "Up to date") : "Publish"}
          </button>
          {status === "published" && (
            <button type="button" className="link-button link-danger" disabled={pending} onClick={unpublish}>
              Unpublish
            </button>
          )}
        </div>

        <p className="form-status" role="status">
          {pending ? "Working…" : message}
        </p>
        {serverErrors.length > 0 && (
          <div className="form-error" role="alert">
            <ul>
              {serverErrors.map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          </div>
        )}

        {status === "published" && publicUrl && (
          <div className="share-box">
            <p className="form-label">Public link</p>
            <div className="share-row">
              <input className="input" readOnly value={publicUrl} onFocus={(e) => e.target.select()} aria-label="Public link" />
              <button type="button" className="button" onClick={copyLink}>
                Copy
              </button>
            </div>
            <div className="share-links">
              <a href={publicUrl} target="_blank" rel="noopener">
                Open
              </a>
              <a
                href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(publicUrl)}`}
                target="_blank"
                rel="noopener"
              >
                Share on LinkedIn
              </a>
            </div>
            {publicOutdated && <p className="form-hint">The public link still shows the last published version.</p>}
            <p className="form-label">Link preview</p>
            <Image
              // A new query string after each publish makes the browser fetch the new image.
              src={`/c/${slug}/og?r=${previewRound}`}
              alt="The image LinkedIn and other sites show for this link"
              width={1200}
              height={630}
              unoptimized
              className="share-preview"
            />
          </div>
        )}
      </div>

      <div className="editor-preview" aria-label="Preview">
        <p className="form-label">Preview</p>
        <CardView card={state.preview} />
      </div>
    </div>
  );
}
