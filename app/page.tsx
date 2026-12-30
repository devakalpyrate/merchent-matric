import Link from "next/link";
import { loadRows } from "../lib/data";
import { toRange, type Period } from "../lib/dates";
import {
  netSales,
  orderCount,
  refundAmount,
  repeatCustomerRate,
  returnedUnits,
  returnsBreakdown,
  salesByChannel,
  salesOverTime,
  topProducts,
} from "../lib/metrics";
import { ChartsSection } from "./components/ChartsSection";
import { RepeatCustomersDrawer } from "./components/RepeatCustomersDrawer";

const periods: Period[] = ["last week", "this week", "last month", "this month"];
const today = "2025-10-29";

const money = (v: number | null) =>
  v === null
    ? "No data"
    : new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
      }).format(v);

const count = (v: number | null) =>
  v === null ? "No data" : new Intl.NumberFormat("en-US").format(v);

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ period?: string; category?: string }>;
}) {
  const params = await searchParams;
  const asked = params.period as Period;
  const period = periods.includes(asked) ? asked : "last week";
  const rows = loadRows();
  const categories = Array.from(
    new Set(rows.map((r) => r.product_category).filter(Boolean)),
  ).sort();
  const category =
    params.category && categories.includes(params.category)
      ? params.category
      : undefined;

  const { start, end, unfinished } = toRange(period, today);
  const sales = netSales(rows, start, end, category);
  const orders = orderCount(rows, start, end, category);
  const returned = returnedUnits(rows, start, end, category);
  const refunds = refundAmount(rows, start, end, category);
  const rate = repeatCustomerRate(rows, start, end, category);

  const dailySales = salesOverTime(rows, start, end, category);
  const products = topProducts(rows, start, end, category);
  const channels = salesByChannel(rows, start, end, category);
  const returnsList = returnsBreakdown(rows, start, end, category);

  const before = unfinished ? null : toRange(period, start);
  const previous = before
    ? repeatCustomerRate(rows, before.start, before.end, category)
    : null;
  const delta =
    rate && previous
      ? Number((rate.percent - previous.percent).toFixed(1))
      : null;

  const href = (p: Period, cat?: string) => {
    const query = new URLSearchParams({ period: p });
    if (cat) query.set("category", cat);
    return `?${query.toString()}`;
  };

  return (
    <div className="shell">
      <div className="orb orb-one" aria-hidden="true" />
      <div className="orb orb-two" aria-hidden="true" />

      <main className="page">
        <header className="header animate-in">
          <div>
            <p className="eyebrow">Shopify Store Analytics</p>
            <h1>Merchant Metrics</h1>
          </div>
          <nav className="top-nav" aria-label="Primary navigation">
            <Link href="/" className="tab" aria-current="page">
              Dashboard
            </Link>
            <Link href="/chat" className="tab">
              AI Chat
            </Link>
          </nav>
          <div className="meta">
            <span className="date-pill">
              {start} to {end}
            </span>
            {unfinished ? (
              <span className="badge badge-warn">
                <span className="pulse-dot" />
                Unfinished
              </span>
            ) : (
              <span className="badge badge-ok">Complete</span>
            )}
          </div>
        </header>

        <section
          className="controls animate-in"
          style={{ animationDelay: "60ms" }}
        >
          <nav className="tabs" aria-label="Period selector">
            {periods.map((p) => (
              <a
                key={p}
                href={href(p, category)}
                className="tab"
                aria-current={p === period ? "page" : undefined}
              >
                {p}
              </a>
            ))}
          </nav>

          <nav className="filters" aria-label="Category filter">
            <a
              href={href(period)}
              className="chip"
              aria-current={!category ? "true" : undefined}
            >
              All categories
            </a>
            {categories.map((cat) => (
              <a
                key={cat}
                href={href(period, cat)}
                className="chip"
                aria-current={category === cat ? "true" : undefined}
              >
                {cat}
              </a>
            ))}
          </nav>
        </section>

        <section className="grid" aria-label="Key metrics">
          <article
            className="card card-emerald animate-in"
            style={{ animationDelay: "110ms" }}
          >
            <p className="card-label">Net sales</p>
            <p className={`card-value ${sales === null ? "is-empty" : ""}`}>
              {money(sales)}
            </p>
            <p className="card-note">Sum of line totals by order date</p>
          </article>

          <article
            className="card card-indigo animate-in"
            style={{ animationDelay: "160ms" }}
          >
            <p className="card-label">Order count</p>
            <p className={`card-value ${orders === null ? "is-empty" : ""}`}>
              {count(orders)}
            </p>
            <p className="card-note">Unique orders by order date</p>
          </article>

          <article
            className="card card-amber animate-in"
            style={{ animationDelay: "210ms" }}
          >
            <p className="card-label">Returned units</p>
            <p className={`card-value ${returned === null ? "is-empty" : ""}`}>
              {count(returned)}
            </p>
            <p className="card-note">Returned items by return date</p>
          </article>

          <article
            className="card card-rose animate-in"
            style={{ animationDelay: "260ms" }}
          >
            <p className="card-label">Refund amount</p>
            <p className={`card-value ${refunds === null ? "is-empty" : ""}`}>
              {money(refunds)}
            </p>
            <p className="card-note">Refunded total by return date</p>
          </article>

          <article
            className="card card-wide card-teal animate-in"
            style={{ animationDelay: "300ms" }}
          >
            <div className="card-row">
              <div>
                <p className="card-label">Repeat customer rate</p>
                <p className={`card-value ${!rate ? "is-empty" : ""}`}>
                  {rate
                    ? `${rate.percent}% (${rate.repeat} of ${rate.total})`
                    : "No data"}
                </p>
                <p className="card-note">
                  Customers with 2 or more distinct orders in this period
                </p>
              </div>
              {before && (
                <div className="comparison">
                  <p className="card-label">vs previous complete period</p>
                  <p
                    className={`comparison-value ${
                      delta === null
                        ? "is-empty"
                        : delta > 0
                          ? "delta-up"
                          : delta < 0
                            ? "delta-down"
                            : ""
                    }`}
                  >
                    {delta !== null
                      ? `${delta > 0 ? "+" : ""}${delta.toFixed(1)} pts`
                      : "No data"}
                  </p>
                  <p className="card-note">
                    {before.start} to {before.end}
                  </p>
                </div>
              )}
            </div>
          </article>
        </section>

        <RepeatCustomersDrawer
          customers={rate ? rate.list : []}
          hasData={rate !== null}
        />

        <ChartsSection
          dailySales={dailySales}
          products={products}
          channels={channels}
          returnsList={returnsList}
          repeatRate={rate}
        />
      </main>
    </div>
  );
}
