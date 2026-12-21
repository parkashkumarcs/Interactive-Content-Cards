import type { StatsData } from "@/lib/cards/types";

export function StatsBody({ data }: { data: StatsData }) {
  return (
    <dl className="icc-stats">
      {data.tiles.map((tile, i) => (
        <div key={i} className="icc-stat">
          <dt className="icc-stat-label">{tile.label}</dt>
          <dd className="icc-stat-value">{tile.value}</dd>
          {tile.caption && <dd className="icc-stat-caption">{tile.caption}</dd>}
        </div>
      ))}
    </dl>
  );
}
