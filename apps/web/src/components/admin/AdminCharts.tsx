import { useState } from "react";

export interface TrendPoint {
  label: string;
  value: number;
}

export function AdminTrendChart({
  title,
  subtitle,
  points,
  color = "#7c3aed",
  valuePrefix = "",
  valueSuffix = "",
}: {
  title: string;
  subtitle?: string;
  points: TrendPoint[];
  color?: string;
  valuePrefix?: string;
  valueSuffix?: string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const width = 560;
  const height = 160;
  const padX = 24;
  const padY = 18;
  const maxVal = Math.max(1, ...points.map((p) => p.value));
  const total = points.reduce((acc, p) => acc + p.value, 0);

  const coords = points.map((p, idx) => {
    const x =
      points.length <= 1 ? width / 2 : padX + (idx / (points.length - 1)) * (width - padX * 2);
    const y = height - padY - (p.value / maxVal) * (height - padY * 2);
    return { x, y, ...p };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");
  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1]!.x.toFixed(1)} ${height - padY} L ${coords[0]!.x.toFixed(1)} ${height - padY} Z`
      : "";

  const activePoint = hoverIdx !== null ? coords[hoverIdx] : null;
  const gradId = `grad-${title.replace(/[^a-zA-Z0-9]/g, "")}`;

  return (
    <div className="rounded-xl border border-border-subtle bg-surface-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-text-main">{title}</h3>
          {subtitle ? <p className="text-[11px] text-text-secondary">{subtitle}</p> : null}
        </div>
        <div className="text-right">
          <p className="text-base font-extrabold text-text-main">
            {valuePrefix}
            {activePoint ? activePoint.value.toLocaleString() : total.toLocaleString()}
            {valueSuffix}
          </p>
          <p className="text-[10px] text-text-secondary">
            {activePoint ? activePoint.label : `Total (${points.length}d)`}
          </p>
        </div>
      </div>

      {coords.length === 0 ? (
        <p className="py-10 text-center text-xs text-text-secondary">No activity in range.</p>
      ) : (
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="mt-2 h-40 w-full overflow-visible"
          role="img"
          aria-label={title}
        >
          <defs>
            <linearGradient id={gradId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.28" />
              <stop offset="100%" stopColor={color} stopOpacity="0.01" />
            </linearGradient>
          </defs>
          {[0.25, 0.5, 0.75, 1].map((ratio) => {
            const yPos = height - padY - ratio * (height - padY * 2);
            return (
              <line
                key={ratio}
                x1={padX}
                x2={width - padX}
                y1={yPos}
                y2={yPos}
                stroke="currentColor"
                strokeOpacity="0.1"
                strokeDasharray="3 3"
              />
            );
          })}
          {areaPath ? <path d={areaPath} fill={`url(#${gradId})`} /> : null}
          {linePath ? (
            <path d={linePath} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
          ) : null}
          {coords.map((pt, idx) => (
            <g
              key={pt.label}
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
              className="cursor-pointer"
            >
              <circle cx={pt.x} cy={pt.y} r="10" fill="transparent" />
              <circle
                cx={pt.x}
                cy={pt.y}
                r={hoverIdx === idx ? 4.5 : 2}
                fill={color}
                stroke="#ffffff"
                strokeWidth="1.2"
              />
            </g>
          ))}
        </svg>
      )}
    </div>
  );
}

export function AdminBarChart({
  title,
  subtitle,
  points,
  color = "#2563eb",
}: {
  title: string;
  subtitle?: string;
  points: TrendPoint[];
  color?: string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const maxVal = Math.max(1, ...points.map((p) => p.value));
  const width = 560;
  const height = 140;
  const padX = 16;
  const padY = 16;
  const barGap = 4;
  const barW = points.length > 0 ? Math.max(6, (width - padX * 2) / points.length - barGap) : 12;

  return (
    <div className="rounded-xl border border-border-subtle bg-surface-card p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-text-main">{title}</h3>
          {subtitle ? <p className="text-[11px] text-text-secondary">{subtitle}</p> : null}
        </div>
        {hoverIdx !== null && points[hoverIdx] ? (
          <span className="text-xs font-bold text-text-main">
            {points[hoverIdx]!.label}: {points[hoverIdx]!.value}
          </span>
        ) : null}
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="mt-2 h-36 w-full"
        role="img"
        aria-label={title}
      >
        {points.map((pt, idx) => {
          const h = Math.max(3, (pt.value / maxVal) * (height - padY * 2));
          const x = padX + idx * (barW + barGap);
          const y = height - padY - h;
          return (
            <rect
              key={pt.label}
              x={x}
              y={y}
              width={barW}
              height={h}
              rx={3}
              fill={color}
              fillOpacity={hoverIdx === idx ? 1 : 0.78}
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
              className="cursor-pointer transition-opacity"
            />
          );
        })}
      </svg>
    </div>
  );
}
