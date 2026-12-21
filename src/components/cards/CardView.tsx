import Link from "next/link";
import { useId } from "react";
import type { Card } from "@/lib/cards/types";
import { SITE_NAME } from "@/lib/site";
import { CalculatorBody } from "./CalculatorBody";
import { ChartBody } from "./ChartBody";
import { ComparisonBody } from "./ComparisonBody";
import { StatsBody } from "./StatsBody";
import { TableBody } from "./TableBody";

/**
 * Renders a validated card. Only pass cards that went through `validateCard`
 * (or typed literals); the body components trust the shape.
 */
export function CardView({ card, headingLevel = 2 }: { card: Card; headingLevel?: 1 | 2 }) {
  const titleId = useId();
  const Heading = headingLevel === 1 ? "h1" : "h2";

  return (
    <article className="icc" aria-labelledby={titleId}>
      <header className="icc-head">
        <Heading id={titleId} className="icc-title">
          {card.title}
        </Heading>
        {card.subtitle && <p className="icc-subtitle">{card.subtitle}</p>}
      </header>

      <div className="icc-body">{renderBody(card)}</div>

      <footer className="icc-foot">
        {card.source && <p>Source: {card.source}</p>}
        {card.note && <p>{card.note}</p>}
        <p className="icc-badge">
          Made with <Link href="/">{SITE_NAME}</Link>
        </p>
      </footer>
    </article>
  );
}

function renderBody(card: Card) {
  switch (card.type) {
    case "table":
      return <TableBody data={card.data} />;
    case "chart":
      return <ChartBody data={card.data} title={card.title} />;
    case "comparison":
      return <ComparisonBody data={card.data} />;
    case "stats":
      return <StatsBody data={card.data} />;
    case "calculator":
      return <CalculatorBody data={card.data} />;
  }
}
