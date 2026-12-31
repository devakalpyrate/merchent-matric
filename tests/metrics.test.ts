import { expect, test } from "vitest";
import { loadRows } from "../lib/data";
import { toRange } from "../lib/dates";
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
import { runFallbackResponse } from "../lib/fallback";
import { executeMetricTool } from "../lib/tools";

const today = "2025-10-29";

test("converts relative periods into exact Monday-to-Sunday and month dates", () => {
  expect(toRange("last week", today)).toEqual({
    start: "2025-10-20",
    end: "2025-10-26",
    unfinished: false,
  });
  expect(toRange("this week", today)).toEqual({
    start: "2025-10-27",
    end: "2025-10-29",
    unfinished: true,
  });
  expect(toRange("last month", today)).toEqual({
    start: "2025-09-01",
    end: "2025-09-30",
    unfinished: false,
  });
  expect(toRange("this month", today)).toEqual({
    start: "2025-10-01",
    end: "2025-10-29",
    unfinished: true,
  });
  expect(toRange("last month", "2026-01-15")).toEqual({
    start: "2025-12-01",
    end: "2025-12-31",
    unfinished: false,
  });
  expect(toRange("this week", "2025-10-26")).toEqual({
    start: "2025-10-20",
    end: "2025-10-26",
    unfinished: true,
  });
  expect(toRange("last week", "2025-10-26")).toEqual({
    start: "2025-10-13",
    end: "2025-10-19",
    unfinished: false,
  });
});

test("returns null for all metrics when no rows match", () => {
  const rows = loadRows();
  expect(netSales(rows, "2026-01-01", "2026-01-07")).toBeNull();
  expect(orderCount(rows, "2026-01-01", "2026-01-07")).toBeNull();
  expect(returnedUnits(rows, "2026-01-01", "2026-01-07")).toBeNull();
  expect(refundAmount(rows, "2026-01-01", "2026-01-07")).toBeNull();
  expect(repeatCustomerRate(rows, "2026-01-01", "2026-01-07")).toBeNull();
});

test("computes netSales and unique orderCount across multi-line orders and categories", () => {
  const rows = loadRows();
  expect(netSales(rows, "2025-10-20", "2025-10-26")).toBe(543.5);
  expect(orderCount(rows, "2025-10-20", "2025-10-26")).toBe(4);
  expect(netSales(rows, "2025-10-20", "2025-10-26", "Outerwear")).toBe(356.1);
  expect(orderCount(rows, "2025-10-20", "2025-10-26", "Accessories")).toBe(2);
});

test("computes returnedUnits and refundAmount by return_date", () => {
  const rows = loadRows();
  expect(returnedUnits(rows, "2025-10-20", "2025-10-26")).toBe(4);
  expect(refundAmount(rows, "2025-10-20", "2025-10-26")).toBe(792.15);
  expect(returnedUnits(rows, "2025-10-20", "2025-10-26", "Bottoms")).toBeNull();
  expect(returnedUnits(rows, "2025-10-27", "2025-10-29")).toBe(1);
  expect(refundAmount(rows, "2025-10-27", "2025-10-29")).toBe(74);
});

test("computes repeatCustomerRate with counts, percentage, and customer list", () => {
  const rows = loadRows();
  expect(repeatCustomerRate(rows, "2025-10-20", "2025-10-26")).toEqual({
    repeat: 0,
    total: 4,
    percent: 0,
    list: [],
  });
  expect(repeatCustomerRate(rows, "2025-10-01", "2025-10-29")).toEqual({
    repeat: 1,
    total: 12,
    percent: 8.3,
    list: [{ id: "C-10642", orders: 2, spend: 294.15 }],
  });
});

test("computes graphical breakdown helpers for sales over time, products, channels, and returns", () => {
  const rows = loadRows();
  const daily = salesOverTime(rows, "2025-10-20", "2025-10-26");
  expect(daily).toHaveLength(4);
  expect(daily[0]).toEqual({ date: "2025-10-21", sales: 159, orders: 1 });

  const products = topProducts(rows, "2025-10-20", "2025-10-26");
  expect(products[0]).toEqual({
    title: "Alpine Down Parka",
    units: 1,
    revenue: 197.1,
  });

  const channels = salesByChannel(rows, "2025-10-20", "2025-10-26");
  expect(channels[0]).toEqual({
    channel: "Online Store",
    sales: 397.5,
    orders: 2,
  });

  const returnsList = returnsBreakdown(rows, "2025-10-20", "2025-10-26");
  expect(returnsList).toHaveLength(4);
  expect(returnsList[0].customerId).toBe("C-11276");
});

test("executes metric tools with exact dates and returns chart data or No data", () => {
  const salesTool = executeMetricTool("get_net_sales", {
    start: "2025-10-20",
    end: "2025-10-26",
  });
  expect(salesTool.summary.netSales).toBe(543.5);
  expect(salesTool.chart?.points).toHaveLength(4);

  const emptyTool = executeMetricTool("get_returns_report", {
    start: "2026-01-01",
    end: "2026-01-07",
  });
  expect(emptyTool.summary.returnedUnits).toBe("No data");
  expect(emptyTool.chart).toBeUndefined();

  const topTool = executeMetricTool("get_top_products", {
    start: "2025-10-01",
    end: "2025-10-15",
    rankBy: "units",
  });
  expect(topTool.chart?.points[0].label).toBe("Alpine Down Parka");
});

test("handles OpenRouter 429 fallback deterministically for demo and out-of-scope questions", () => {
  const jackets = runFallbackResponse("Which jackets came back as returns last week?");
  expect(jackets.toolResult?.tool).toBe("get_returns_report");
  expect(jackets.toolResult?.args.start).toBe("2025-10-20");
  expect(jackets.toolResult?.args.end).toBe("2025-10-26");
  expect(jackets.toolResult?.summary.returnedUnits).toBe(4);

  const outOfScope = runFallbackResponse("what's my ad spend on Meta this month");
  expect(outOfScope.toolResult).toBeNull();
});
