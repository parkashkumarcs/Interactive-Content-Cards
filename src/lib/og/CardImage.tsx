import { ImageResponse } from "next/og";
import type { CSSProperties, ReactNode } from "react";
import type { CalculatorData, Card, ChartData, ComparisonData, StatsData, TableData } from "@/lib/cards/types";
import { SITE_NAME } from "@/lib/site";
import {
  bodyHeight,
  calculatorPreview,
  chartGeometry,
  clip,
  comparisonPreview,
  fits,
  FRAME,
  OG_HEIGHT,
  OG_WIDTH,
  rowsThatFit,
  SERIES_COLORS,
  statValueSize,
  tablePreview,
  titleLayout,
} from "./layout";

/**
 * The link-preview image for a card: what LinkedIn, X, Slack and WhatsApp
 * show above a shared link. Rendered by next/og (Satori): flexbox only, and
 * every element with more than one child needs `display: flex`.
 * The bundled font has one weight, so hierarchy comes from size and colour.
 */

const INK = "#191919";
const INK_2 = "#666666";
const GRID = "#e7e7e7";
const AXIS = "#c2c2c2";
const ACCENT = "#2370cd";
const AFTER = "#006c10";
const PAD_X = 64;
const CONTENT_W = OG_WIDTH - PAD_X * 2;

const KICKER: Record<Card["type"], string> = {
  table: "Interactive table",
  chart: "Interactive chart",
  comparison: "Interactive comparison",
  stats: "Key numbers",
  calculator: "Interactive calculator",
};

const flex = (style: CSSProperties = {}): CSSProperties => ({ display: "flex", ...style });

export function cardImageResponse(card: Card, headers?: Record<string, string>): ImageResponse {
  return new ImageResponse(<CardImage card={card} />, { width: OG_WIDTH, height: OG_HEIGHT, headers });
}

function CardImage({ card }: { card: Card }) {
  const title = titleLayout(card.title, CONTENT_W);
  const height = bodyHeight(card.title, Boolean(card.subtitle), CONTENT_W);
  return (
    <div
      style={flex({
        width: "100%",
        height: "100%",
        flexDirection: "column",
        padding: `${FRAME.padTop}px ${PAD_X}px ${FRAME.padBottom}px`,
        background: "#ffffff",
        color: INK,
        fontSize: 24,
        borderTop: `${FRAME.accentBar}px solid ${ACCENT}`,
      })}
    >
      <div
        style={flex({
          flexShrink: 0,
          height: FRAME.kicker,
          fontSize: 22,
          color: ACCENT,
          letterSpacing: 1,
          textTransform: "uppercase",
        })}
      >
        {KICKER[card.type]}
      </div>
      <div
        style={flex({
          flexShrink: 0,
          marginTop: FRAME.titleGap,
          fontSize: title.fontSize,
          lineHeight: FRAME.titleLineHeight,
          letterSpacing: -1,
        })}
      >
        {title.text}
      </div>
      {card.subtitle && (
        <div
          style={flex({
            flexShrink: 0,
            marginTop: FRAME.subtitleGap,
            fontSize: FRAME.subtitleSize,
            lineHeight: 1.2,
            color: INK_2,
          })}
        >
          {clip(card.subtitle, fits(CONTENT_W, FRAME.subtitleSize))}
        </div>
      )}

      {/* The body is sized to the space left; overflow is clipped as a last resort. */}
      <div style={flex({ height, marginTop: FRAME.bodyGap, overflow: "hidden", flexShrink: 0 })}>
        <Body card={card} height={height} />
      </div>

      <div
        style={flex({
          flexShrink: 0,
          marginTop: "auto",
          height: FRAME.footer,
          paddingTop: 18,
          borderTop: `2px solid ${GRID}`,
          justifyContent: "space-between",
          alignItems: "center",
          fontSize: 22,
          color: INK_2,
        })}
      >
        <div style={flex({ color: ACCENT })}>Open to explore the interactive version →</div>
        <div style={flex({ color: INK })}>{SITE_NAME}</div>
      </div>
    </div>
  );
}

function Body({ card, height }: { card: Card; height: number }) {
  switch (card.type) {
    case "chart":
      return <ChartImage data={card.data} height={height} />;
    case "stats":
      return <StatsImage data={card.data} height={height} />;
    case "comparison":
      return <ComparisonImage data={card.data} height={height} />;
    case "table":
      return <TableImage data={card.data} height={height} />;
    case "calculator":
      return <CalculatorImage data={card.data} height={height} />;
  }
}

const MORE_H = 34; // the "+ N more" line

function More({ children }: { children: ReactNode }) {
  return <div style={flex({ marginTop: 10, fontSize: 20, color: INK_2 })}>{children}</div>;
}

// ---------- Chart ----------

function ChartImage({ data, height }: { data: ChartData; height: number }) {
  const showLegend = data.series.length > 1;
  const g = chartGeometry(data, CONTENT_W, Math.min(300, showLegend ? height - 36 : height));
  const isLine = data.kind === "line";

  return (
    <div style={flex({ flexDirection: "column", width: CONTENT_W })}>
      {showLegend && (
        <div style={flex({ gap: 28, height: 36, fontSize: 20, color: INK_2, alignItems: "center" })}>
          {data.series.slice(0, 6).map((s, i) => (
            <div key={i} style={flex({ alignItems: "center", gap: 10 })}>
              <div
                style={flex({
                  width: isLine ? 24 : 16,
                  height: isLine ? 4 : 16,
                  borderRadius: isLine ? 2 : 4,
                  background: SERIES_COLORS[i],
                })}
              />
              {clip(s.name, 26)}
            </div>
          ))}
        </div>
      )}
      <div style={flex({ position: "relative", width: g.width, height: g.height })}>
        <svg width={g.width} height={g.height} viewBox={`0 0 ${g.width} ${g.height}`}>
          {g.ticks.map((t, i) => (
            <line
              key={i}
              x1={g.plot.left}
              x2={g.plot.right}
              y1={t.y}
              y2={t.y}
              stroke={t.zero ? AXIS : GRID}
              strokeWidth={2}
            />
          ))}
          {g.bars.map((b, i) => (
            <path key={i} d={b.d} fill={b.color} />
          ))}
          {g.lines.map((l, i) => (
            <path key={i} d={l.d} fill="none" stroke={l.color} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />
          ))}
          {g.lines.map((l, i) =>
            l.end ? <circle key={i} cx={l.end.x} cy={l.end.y} r={8} fill={l.color} stroke="#ffffff" strokeWidth={4} /> : null,
          )}
        </svg>
        {/* Text sits outside the SVG so it uses the image font. */}
        {g.ticks.map((t, i) => (
          <div
            key={`t${i}`}
            style={flex({
              position: "absolute",
              left: 0,
              top: t.y - 13,
              width: g.plot.left - 14,
              justifyContent: "flex-end",
              fontSize: 20,
              color: INK_2,
            })}
          >
            {t.label}
          </div>
        ))}
        {g.categories.map((c, i) => (
          <div
            key={`c${i}`}
            style={flex({
              position: "absolute",
              left: c.x - 120,
              top: g.plot.bottom + 10,
              width: 240,
              justifyContent: "center",
              fontSize: 20,
              color: INK_2,
            })}
          >
            {c.label}
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------- Stats ----------

function StatsImage({ data, height }: { data: StatsData; height: number }) {
  const tiles = data.tiles.slice(0, 4);
  const gap = 20;
  const inner = (CONTENT_W - gap * (tiles.length - 1)) / tiles.length - 40 - 4; // minus padding and border
  const valueSize = statValueSize(
    tiles.map((t) => t.value),
    inner,
  );
  return (
    // Tiles take the body's full height and clip inside their own border, so the frame stays whole.
    <div style={flex({ gap, width: CONTENT_W, height: height - 16, alignItems: "stretch" })}>
      {tiles.map((t, i) => (
        <div
          key={i}
          style={flex({
            flex: 1,
            flexDirection: "column",
            padding: "18px 20px",
            border: `2px solid ${GRID}`,
            borderRadius: 16,
            overflow: "hidden",
          })}
        >
          <div style={flex({ fontSize: 22, color: INK_2 })}>{clip(t.label, fits(inner, 22, 2))}</div>
          <div style={flex({ marginTop: 10, fontSize: valueSize, lineHeight: 1.1, letterSpacing: -1 })}>
            {clip(t.value, fits(inner, valueSize, 2))}
          </div>
          {t.caption && (
            <div style={flex({ marginTop: 10, fontSize: 20, color: INK_2 })}>{clip(t.caption, fits(inner, 20, 3))}</div>
          )}
        </div>
      ))}
    </div>
  );
}

// ---------- Comparison ----------

function ComparisonImage({ data, height }: { data: ComparisonData; height: number }) {
  const cols = [0.3, 0.35, 0.35].map((f) => Math.floor(CONTENT_W * f));
  // Header 36px, each one-line row 51px, plus room for the "+ N more" line.
  const rows = rowsThatFit(height, 36 + MORE_H, 51, 5);
  const p = comparisonPreview(data, rows, fits(cols[0] - 16, 24), fits(cols[1] - 16, 24));
  const cell = (w: number, style: CSSProperties = {}): CSSProperties => flex({ width: w, paddingRight: 16, ...style });
  return (
    <div style={flex({ flexDirection: "column", width: CONTENT_W })}>
      <div style={flex({ fontSize: 20, color: INK_2, paddingBottom: 10, borderBottom: `2px solid ${AXIS}` })}>
        <div style={cell(cols[0])}>{p.groupName ?? ""}</div>
        <div style={cell(cols[1])}>{p.beforeLabel}</div>
        <div style={cell(cols[2], { color: AFTER })}>{p.afterLabel}</div>
      </div>
      {p.rows.map((r, i) => (
        <div key={i} style={flex({ fontSize: 24, padding: "10px 0", borderBottom: `2px solid ${GRID}` })}>
          <div style={cell(cols[0])}>{r.label}</div>
          <div style={cell(cols[1], { color: INK_2 })}>{r.before}</div>
          <div style={cell(cols[2])}>{r.after}</div>
        </div>
      ))}
      {p.hiddenRows > 0 && <More>+ {p.hiddenRows} more in the interactive card</More>}
    </div>
  );
}

// ---------- Table ----------

function TableImage({ data, height }: { data: TableData; height: number }) {
  const cols = Math.min(5, data.columns.length);
  const colW = Math.floor(CONTENT_W / cols);
  // Header 36px, each row 47px, plus room for the "+ N more" line.
  const p = tablePreview(data, rowsThatFit(height, 36 + MORE_H, 47, 6), cols, fits(colW - 16, 22));
  const cell = (right: boolean, style: CSSProperties = {}): CSSProperties =>
    flex({ width: colW, justifyContent: right ? "flex-end" : "flex-start", paddingRight: right ? 0 : 16, paddingLeft: right ? 16 : 0, ...style });
  return (
    <div style={flex({ flexDirection: "column", width: CONTENT_W })}>
      <div style={flex({ fontSize: 20, color: INK_2, paddingBottom: 8, borderBottom: `2px solid ${AXIS}` })}>
        {p.headers.map((h, i) => (
          <div key={i} style={cell(h.right)}>
            {h.label}
          </div>
        ))}
      </div>
      {p.rows.map((r, ri) => (
        <div key={ri} style={flex({ fontSize: 22, padding: "8px 0", borderBottom: `2px solid ${GRID}` })}>
          {r.map((v, ci) => (
            <div key={ci} style={cell(p.headers[ci].right)}>
              {v}
            </div>
          ))}
        </div>
      ))}
      {(p.hiddenRows > 0 || p.hiddenColumns > 0) && (
        <More>
          {[
            p.hiddenRows > 0 && `+ ${p.hiddenRows} more ${p.hiddenRows === 1 ? "row" : "rows"}`,
            p.hiddenColumns > 0 && `${p.hiddenColumns} more ${p.hiddenColumns === 1 ? "column" : "columns"}`,
          ]
            .filter(Boolean)
            .join(", ")}{" "}
          — sort and search in the interactive card
        </More>
      )}
    </div>
  );
}

// ---------- Calculator ----------

function CalculatorImage({ data, height }: { data: CalculatorData; height: number }) {
  // Each input (label + slider) takes about 71px.
  const p = calculatorPreview(data, rowsThatFit(height + 16, 0, 71, 4));
  const half = Math.floor((CONTENT_W - 40) / 2);
  return (
    <div style={flex({ gap: 40, width: CONTENT_W })}>
      <div style={flex({ flexDirection: "column", width: half, gap: 16 })}>
        {p.inputs.map((inp, i) => (
          <div key={i} style={flex({ flexDirection: "column" })}>
            <div style={flex({ justifyContent: "space-between", fontSize: 21 })}>
              <div style={flex({ color: INK_2 })}>{inp.label}</div>
              <div style={flex({})}>{inp.value}</div>
            </div>
            {/* A drawn slider: track with a knob, to signal the card is adjustable. */}
            <div style={flex({ position: "relative", marginTop: 10, height: 18, alignItems: "center" })}>
              <div style={flex({ width: "100%", height: 6, borderRadius: 3, background: GRID })} />
              <div
                style={flex({
                  position: "absolute",
                  left: Math.round(half * sliderShare(data, i)) - 9,
                  width: 18,
                  height: 18,
                  borderRadius: 9,
                  background: ACCENT,
                })}
              />
            </div>
          </div>
        ))}
      </div>
      <div
        style={flex({
          flexDirection: "column",
          width: half,
          padding: "24px 28px",
          border: `2px solid ${GRID}`,
          borderRadius: 16,
        })}
      >
        {p.primary && (
          <>
            <div style={flex({ fontSize: 22, color: INK_2 })}>{p.primary.label}</div>
            <div style={flex({ marginTop: 6, fontSize: 64, letterSpacing: -1 })}>{clip(p.primary.value, 14)}</div>
          </>
        )}
        {p.others.map((o, i) => (
          <div
            key={i}
            style={flex({
              justifyContent: "space-between",
              marginTop: 14,
              paddingTop: 12,
              borderTop: `2px solid ${GRID}`,
              fontSize: 21,
            })}
          >
            <div style={flex({ color: INK_2 })}>{o.label}</div>
            <div style={flex({})}>{o.value}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function sliderShare(data: CalculatorData, i: number): number {
  const inp = data.inputs[i];
  return Math.min(1, Math.max(0, (inp.default - inp.min) / (inp.max - inp.min)));
}
