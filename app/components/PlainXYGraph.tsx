"use client";

import { useState } from "react";
import type { ChartSeriesPoint } from "../../lib/tools";

type Props = {
  kind: "line" | "bar" | "pie";
  title: string;
  xLabel?: string;
  yLabel?: string;
  valuePrefix?: string;
  highlightLabel?: string;
  highlightNote?: string;
  points: ChartSeriesPoint[];
};

const SLICE_COLORS = [
  "#f97316",
  "#fbbf24",
  "#fb7185",
  "#38bdf8",
  "#34d399",
  "#a78bfa",
];

const shortLabel = (label: string, max = 14) =>
  label.length > max ? `${label.slice(0, max - 1)}…` : label;

function pieSlicePath(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number,
): string {
  const x1 = cx + r * Math.cos(startAngle);
  const y1 = cy + r * Math.sin(startAngle);
  const x2 = cx + r * Math.cos(endAngle);
  const y2 = cy + r * Math.sin(endAngle);
  const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
  return `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
}

export function PlainXYGraph({
  kind,
  title,
  xLabel = "Category",
  yLabel = "Value",
  valuePrefix = "",
  highlightLabel,
  highlightNote,
  points,
}: Props) {
  const [hovered, setHovered] = useState<ChartSeriesPoint | null>(null);
  const [activeKind, setActiveKind] = useState<"line" | "bar" | "pie">(kind);

  if (!points.length) return null;

  const isHighlighted = (label: string) =>
    Boolean(
      highlightLabel &&
        label.toLowerCase() === highlightLabel.trim().toLowerCase(),
    );

  const switcher = (
    <div className="toggle-group" role="group" aria-label="Chart type">
      {(["line", "bar", "pie"] as const).map((shape) => (
        <button
          key={shape}
          type="button"
          className={`toggle-btn ${activeKind === shape ? "is-active" : ""}`}
          onClick={() => setActiveKind(shape)}
        >
          {shape}
        </button>
      ))}
    </div>
  );

  if (activeKind === "pie") {
    const total = points.reduce((acc, p) => acc + Math.max(p.value, 0), 0);
    const cx = 96;
    const cy = 96;
    const r = 82;
    let angle = -Math.PI / 2;

    const slices = points.map((p, idx) => {
      const val = Math.max(p.value, 0);
      const frac = total > 0 ? val / total : 0;
      const start = angle;
      const end = angle + frac * Math.PI * 2;
      angle = end;
      return {
        ...p,
        color: SLICE_COLORS[idx % SLICE_COLORS.length],
        pct: total > 0 ? Math.round(frac * 1000) / 10 : 0,
        start,
        end,
        frac,
      };
    });

    return (
      <div className="plain-graph">
        <div className="plain-graph-head">
          <span className="bar-name">{title}</span>
          <div className="plain-graph-actions">
            {highlightNote && (
              <span className="callout-badge">
                {highlightLabel ? `${highlightLabel}: ` : ""}
                {highlightNote}
              </span>
            )}
            {switcher}
          </div>
        </div>

        <div className="pie-layout">
          <svg
            viewBox="0 0 192 192"
            className="pie-svg"
            role="img"
            aria-label={title}
          >
            {slices.map((s) => {
              const active = hovered?.label === s.label || isHighlighted(s.label);
              if (s.frac >= 0.9999) {
                return (
                  <circle
                    key={s.label}
                    cx={cx}
                    cy={cy}
                    r={r}
                    fill={s.color}
                    stroke="var(--bg)"
                    strokeWidth="2"
                    opacity={active ? 1 : 0.9}
                    onMouseEnter={() => setHovered(s)}
                    onMouseLeave={() => setHovered(null)}
                  />
                );
              }
              if (s.frac <= 0) return null;
              return (
                <path
                  key={s.label}
                  d={pieSlicePath(cx, cy, r, s.start, s.end)}
                  fill={s.color}
                  stroke="var(--bg)"
                  strokeWidth="2"
                  opacity={hovered && !active ? 0.65 : 1}
                  className="pie-slice"
                  onMouseEnter={() => setHovered(s)}
                  onMouseLeave={() => setHovered(null)}
                />
              );
            })}
          </svg>

          <div className="pie-notation">
            {slices.map((s) => {
              const active = hovered?.label === s.label || isHighlighted(s.label);
              return (
                <div
                  key={s.label}
                  className={`pie-note-row ${active ? "is-highlighted" : ""}`}
                  onMouseEnter={() => setHovered(s)}
                  onMouseLeave={() => setHovered(null)}
                >
                  <span
                    className="pie-swatch"
                    style={{ backgroundColor: s.color }}
                  />
                  <span className="pie-note-label">{s.label}</span>
                  <span className="pie-note-val">
                    {valuePrefix}
                    {s.value} ({s.pct}%)
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  const width = 620;
  const height = 250;
  const padLeft = 68;
  const padRight = 32;
  const padTop = 28;
  const padBottom = 48;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;
  const maxVal = Math.max(...points.map((p) => p.value), 1);

  const coords = points.map((p, i) => {
      const x =
      points.length === 1
        ? padLeft + innerW / 2
        : padLeft + 18 + (i / (points.length - 1)) * (innerW - 36);
    const y = padTop + innerH - (p.value / maxVal) * innerH;
    return {
      ...p,
      x,
      y,
      color: SLICE_COLORS[i % SLICE_COLORS.length],
    };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");

  const yTicks = [0, 0.5, 1].map((t) => ({
    y: padTop + innerH - t * innerH,
    label: `${valuePrefix}${Math.round(maxVal * t * 100) / 100}`,
  }));

  const stemWidth = Math.min(30, Math.max(12, innerW / Math.max(points.length * 2.1, 4)));

  return (
    <div className="plain-graph">
      <div className="plain-graph-head">
        <span className="bar-name">{title}</span>
        <div className="plain-graph-actions">
          {hovered ? (
            <span className="hover-pill">
              <span>{hovered.label}</span>
              <strong>
                {valuePrefix}
                {hovered.value}
              </strong>
              {hovered.secondary && <span>{hovered.secondary}</span>}
            </span>
          ) : highlightNote ? (
            <span className="callout-badge">
              {highlightLabel ? `${highlightLabel}: ` : ""}
              {highlightNote}
            </span>
          ) : (
            <span className="chart-hint">Hover points for exact values</span>
          )}
          {switcher}
        </div>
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

        {activeKind === "line" && coords.length > 1 && (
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

        {coords.map((c) => {
          const highlighted = isHighlighted(c.label);
          return (
            <g
              key={c.label}
              className="point-group"
              onMouseEnter={() => setHovered(c)}
              onMouseLeave={() => setHovered(null)}
            >
              {activeKind === "bar" && (
                <rect
                  x={c.x - stemWidth / 2}
                  y={c.y}
                  width={stemWidth}
                  height={Math.max(padTop + innerH - c.y, 2)}
                  rx="4"
                  fill={c.color}
                  className="bar-stem-animate"
                  opacity={hovered?.label === c.label || highlighted ? 1 : 0.85}
                  stroke={highlighted ? "#ffffff" : "none"}
                  strokeWidth={highlighted ? "2" : "0"}
                />
              )}
              <circle cx={c.x} cy={c.y} r="14" fill="transparent" />
              <circle
                cx={c.x}
                cy={c.y}
                r={hovered?.label === c.label || highlighted ? "6.5" : "4"}
                fill="var(--surface-strong)"
                stroke={activeKind === "bar" ? c.color : "var(--teal)"}
                strokeWidth="2.5"
              />
              {highlighted && (
                <text
                  x={c.x}
                  y={Math.max(c.y - 11, 12)}
                  textAnchor="middle"
                  className="callout-svg-text"
                >
                  {valuePrefix}
                  {c.value}
                </text>
              )}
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
          );
        })}
      </svg>

      {activeKind === "bar" && (
        <div className="bar-legend">
          {coords.map((c) => (
            <span key={c.label} className="bar-legend-item">
              <span
                className="pie-swatch"
                style={{ backgroundColor: c.color }}
              />
              <span>
                {c.label}: {valuePrefix}
                {c.value}
              </span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
