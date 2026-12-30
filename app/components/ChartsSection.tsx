"use client";

import { useState } from "react";
import type {
  ChannelBreakdown,
  DailySalesPoint,
  ProductRank,
  RepeatCustomerResult,
  ReturnDetail,
} from "../../lib/metrics";

type Props = {
  dailySales: DailySalesPoint[];
  products: ProductRank[];
  channels: ChannelBreakdown[];
  returnsList: ReturnDetail[];
  repeatRate: RepeatCustomerResult | null;
};

const formatCurrency = (value: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(value);

const shortDate = (iso: string) => iso.slice(5);

export function ChartsSection({
  dailySales,
  products,
  channels,
  returnsList,
  repeatRate,
}: Props) {
  const [rankBy, setRankBy] = useState<"revenue" | "units">("revenue");
  const [hoveredDay, setHoveredDay] = useState<DailySalesPoint | null>(null);

  const maxSales = Math.max(...dailySales.map((d) => d.sales), 1);
  const chartW = 560;
  const chartH = 190;
  const padX = 28;
  const padY = 22;
  const innerW = chartW - padX * 2;
  const innerH = chartH - padY * 2;

  const points = dailySales.map((d, i) => {
    const x =
      dailySales.length === 1
        ? padX + innerW / 2
        : padX + (i / (dailySales.length - 1)) * innerW;
    const y = padY + innerH - (d.sales / maxSales) * innerH;
    return { ...d, x, y };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");

  const areaPath = points.length
    ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padY + innerH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padY + innerH).toFixed(1)} Z`
    : "";

  const sortedProducts = [...products]
    .sort((a, b) =>
      rankBy === "revenue"
        ? b.revenue - a.revenue || b.units - a.units
        : b.units - a.units || b.revenue - a.revenue,
    )
    .slice(0, 6);

  const maxProductVal = Math.max(
    ...sortedProducts.map((p) => (rankBy === "revenue" ? p.revenue : p.units)),
    1,
  );

  const maxChannelSales = Math.max(...channels.map((c) => c.sales), 1);

  const repeatPct = repeatRate ? repeatRate.percent : 0;
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const repeatDash = (repeatPct / 100) * circumference;

  return (
    <section className="charts-grid" aria-label="Graphical analytics">
      <article
        className="chart-card chart-wide animate-in"
        style={{ animationDelay: "360ms" }}
      >
        <div className="chart-header">
          <div>
            <p className="card-label">Sales over time</p>
            <p className="chart-subtitle">Order date vs. daily line total</p>
          </div>
          {hoveredDay ? (
            <div className="hover-pill">
              <span>{hoveredDay.date}</span>
              <strong>{formatCurrency(hoveredDay.sales)}</strong>
              <span>
                {hoveredDay.orders} {hoveredDay.orders === 1 ? "order" : "orders"}
              </span>
            </div>
          ) : (
            <span className="chart-hint">Hover a point for daily detail</span>
          )}
        </div>

        {points.length > 0 ? (
          <div className="svg-wrap">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="line-svg"
              role="img"
              aria-label="Sales over time chart"
            >
              <defs>
                <linearGradient id="orangeArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--teal)" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="var(--teal)" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {[0, 0.5, 1].map((step) => {
                const y = padY + innerH - step * innerH;
                return (
                  <g key={step}>
                    <line
                      x1={padX}
                      y1={y}
                      x2={chartW - padX}
                      y2={y}
                      stroke="var(--border)"
                      strokeDasharray="4 4"
                    />
                  </g>
                );
              })}

              {points.length > 1 && (
                <>
                  <path d={areaPath} fill="url(#orangeArea)" className="area-fade" />
                  <path
                    d={linePath}
                    fill="none"
                    stroke="var(--teal)"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="line-draw"
                  />
                </>
              )}

              {points.map((p) => (
                <g
                  key={p.date}
                  className="point-group"
                  onMouseEnter={() => setHoveredDay(p)}
                  onMouseLeave={() => setHoveredDay(null)}
                >
                  <circle cx={p.x} cy={p.y} r="14" fill="transparent" />
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={hoveredDay?.date === p.date ? "6.5" : "4.5"}
                    fill="var(--surface-strong)"
                    stroke="var(--teal)"
                    strokeWidth="2.5"
                    className="point-dot"
                  />
                  <text
                    x={p.x}
                    y={chartH - 4}
                    textAnchor="middle"
                    className="axis-label"
                  >
                    {shortDate(p.date)}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        ) : (
          <p className="empty">No data</p>
        )}
      </article>

      <article
        className="chart-card animate-in"
        style={{ animationDelay: "410ms" }}
      >
        <div className="chart-header">
          <div>
            <p className="card-label">Top products</p>
            <p className="chart-subtitle">Best sellers in period</p>
          </div>
          <div className="toggle-group" role="group" aria-label="Rank products by">
            <button
              type="button"
              className={`toggle-btn ${rankBy === "revenue" ? "is-active" : ""}`}
              onClick={() => setRankBy("revenue")}
            >
              Revenue
            </button>
            <button
              type="button"
              className={`toggle-btn ${rankBy === "units" ? "is-active" : ""}`}
              onClick={() => setRankBy("units")}
            >
              Units
            </button>
          </div>
        </div>

        {sortedProducts.length > 0 ? (
          <div className="bar-list">
            {sortedProducts.map((p, idx) => {
              const value = rankBy === "revenue" ? p.revenue : p.units;
              const pct = Math.max((value / maxProductVal) * 100, 6);
              return (
                <div key={p.title} className="bar-item">
                  <div className="bar-meta">
                    <span className="bar-name">{p.title}</span>
                    <span className="bar-stat">
                      {rankBy === "revenue"
                        ? formatCurrency(p.revenue)
                        : `${p.units} ${p.units === 1 ? "unit" : "units"}`}
                    </span>
                  </div>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{
                        width: `${pct}%`,
                        animationDelay: `${idx * 70}ms`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="empty">No data</p>
        )}
      </article>

      <article
        className="chart-card animate-in"
        style={{ animationDelay: "460ms" }}
      >
        <div className="chart-header">
          <div>
            <p className="card-label">Customer mix</p>
            <p className="chart-subtitle">Repeat vs. one-time buyers</p>
          </div>
        </div>

        {repeatRate ? (
          <div className="donut-layout">
            <div className="donut-wrap">
              <svg viewBox="0 0 112 112" className="donut-svg">
                <circle
                  cx="56"
                  cy="56"
                  r={radius}
                  fill="none"
                  stroke="var(--border)"
                  strokeWidth="12"
                />
                <circle
                  cx="56"
                  cy="56"
                  r={radius}
                  fill="none"
                  stroke="var(--teal)"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={`${repeatDash} ${circumference}`}
                  transform="rotate(-90 56 56)"
                  className="donut-arc"
                />
              </svg>
              <div className="donut-center">
                <strong>{repeatRate.percent}%</strong>
                <span>repeat</span>
              </div>
            </div>

            <div className="donut-legend">
              <div className="legend-row">
                <span className="legend-dot dot-repeat" />
                <span>Repeat customers</span>
                <strong>{repeatRate.repeat}</strong>
              </div>
              <div className="legend-row">
                <span className="legend-dot dot-once" />
                <span>One-time customers</span>
                <strong>{repeatRate.total - repeatRate.repeat}</strong>
              </div>
              <div className="legend-row legend-total">
                <span>Total customers</span>
                <strong>{repeatRate.total}</strong>
              </div>
            </div>
          </div>
        ) : (
          <p className="empty">No data</p>
        )}
      </article>

      <article
        className="chart-card animate-in"
        style={{ animationDelay: "500ms" }}
      >
        <div className="chart-header">
          <div>
            <p className="card-label">Sales by channel</p>
            <p className="chart-subtitle">Revenue &amp; orders per channel</p>
          </div>
        </div>

        {channels.length > 0 ? (
          <div className="bar-list">
            {channels.map((c, idx) => {
              const pct = Math.max((c.sales / maxChannelSales) * 100, 6);
              return (
                <div key={c.channel} className="bar-item">
                  <div className="bar-meta">
                    <span className="bar-name">{c.channel}</span>
                    <span className="bar-stat">
                      {formatCurrency(c.sales)} · {c.orders}{" "}
                      {c.orders === 1 ? "order" : "orders"}
                    </span>
                  </div>
                  <div className="bar-track">
                    <div
                      className="bar-fill bar-fill-amber"
                      style={{
                        width: `${pct}%`,
                        animationDelay: `${idx * 70}ms`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="empty">No data</p>
        )}
      </article>

      <article
        className="chart-card animate-in"
        style={{ animationDelay: "540ms" }}
      >
        <div className="chart-header">
          <div>
            <p className="card-label">Returned products</p>
            <p className="chart-subtitle">Who returned items &amp; why</p>
          </div>
          <span className="drawer-count">{returnsList.length}</span>
        </div>

        {returnsList.length > 0 ? (
          <div className="returns-list">
            {returnsList.map((item) => (
              <div
                key={`${item.orderId}-${item.productTitle}-${item.returnDate}`}
                className="return-row"
              >
                <div className="return-main">
                  <span className="return-product">{item.productTitle}</span>
                  <span className="return-meta">
                    {item.customerId} · {item.reason} · {item.returnDate}
                  </span>
                </div>
                <span className="return-amount">
                  -{formatCurrency(item.refund)}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="empty">No data</p>
        )}
      </article>
    </section>
  );
}
