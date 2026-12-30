"use client";

import { useState } from "react";
import type { ChartSeriesPoint } from "../../lib/tools";

type Props = {
  kind: "line" | "bar";
  title: string;
  xLabel?: string;
  yLabel?: string;
  valuePrefix?: string;
  points: ChartSeriesPoint[];
};

const shortLabel = (label: string, max = 14) =>
  label.length > max ? `${label.slice(0, max - 1)}…` : label;

export function PlainXYGraph({
  kind,
  title,
  xLabel = "Category",
  yLabel = "Value",
  valuePrefix = "",
  points,
}: Props) {
  const [hovered, setHovered] = useState<ChartSeriesPoint | null>(null);

  if (!points.length) return null;

  const width = 620;
  const height = 240;
  const padLeft = 58;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 48;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;
  const maxVal = Math.max(...points.map((p) => p.value), 1);

  const coords = points.map((p, i) => {
    const x =
      points.length === 1
        ? padLeft + innerW / 2
        : padLeft + (i / (points.length - 1)) * innerW;
    const y = padTop + innerH - (p.value / maxVal) * innerH;
    return { ...p, x, y };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");

  const yTicks = [0, 0.5, 1].map((t) => ({
    y: padTop + innerH - t * innerH,
    label: `${valuePrefix}${Math.round(maxVal * t * 100) / 100}`,
  }));

  const stemWidth = Math.min(28, Math.max(10, innerW / Math.max(points.length * 2.2, 4)));

  return (
    <div className="plain-graph">
      <div className="plain-graph-head">
        <span className="bar-name">{title}</span>
        {hovered ? (
          <span className="hover-pill">
            <span>{hovered.label}</span>
            <strong>
              {valuePrefix}
              {hovered.value}
            </strong>
            {hovered.secondary && <span>{hovered.secondary}</span>}
          </span>
        ) : (
          <span className="chart-hint">Hover points for exact values</span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="plain-graph-svg"
        role="img"
        aria-label={title}
      >
        {yTicks.map((tick) => (
          <g key={tick.label}>
            <line
              x1={padLeft - 5}
              y1={tick.y}
              x2={width - padRight}
              y2={tick.y}
              stroke="var(--border)"
              strokeDasharray="3 4"
            />
            <text
              x={padLeft - 9}
              y={tick.y + 3}
              textAnchor="end"
              className="axis-label"
            >
              {tick.label}
            </text>
          </g>
        ))}

        <line
          x1={padLeft}
          y1={padTop}
          x2={padLeft}
          y2={padTop + innerH}
          stroke="var(--muted)"
          strokeWidth="1.5"
        />
        <line
          x1={padLeft}
          y1={padTop + innerH}
          x2={width - padRight}
          y2={padTop + innerH}
          stroke="var(--muted)"
          strokeWidth="1.5"
        />

        <text
          x={14}
          y={padTop + innerH / 2}
          textAnchor="middle"
          transform={`rotate(-90 14 ${padTop + innerH / 2})`}
          className="axis-title"
        >
          {yLabel}
        </text>
        <text
          x={padLeft + innerW / 2}
          y={height - 6}
          textAnchor="middle"
          className="axis-title"
        >
          {xLabel}
        </text>

        {kind === "line" && coords.length > 1 && (
          <path
            d={linePath}
            fill="none"
            stroke="var(--teal)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="line-draw"
          />
        )}

        {coords.map((c) => (
          <g
            key={c.label}
            className="point-group"
            onMouseEnter={() => setHovered(c)}
            onMouseLeave={() => setHovered(null)}
          >
            {kind === "bar" && (
              <rect
                x={c.x - stemWidth / 2}
                y={c.y}
                width={stemWidth}
                height={Math.max(padTop + innerH - c.y, 2)}
                rx="4"
                fill="var(--teal)"
                opacity={hovered?.label === c.label ? 1 : 0.82}
              />
            )}
            <circle cx={c.x} cy={c.y} r="14" fill="transparent" />
            <circle
              cx={c.x}
              cy={c.y}
              r={hovered?.label === c.label ? "6" : "4"}
              fill="var(--surface-strong)"
              stroke="var(--teal)"
              strokeWidth="2.5"
            />
            <line
              x1={c.x}
              y1={padTop + innerH}
              x2={c.x}
              y2={padTop + innerH + 4}
              stroke="var(--muted)"
              strokeWidth="1.2"
            />
            <text
              x={c.x}
              y={padTop + innerH + 17}
              textAnchor="middle"
              className="axis-label"
            >
              {shortLabel(c.label)}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
