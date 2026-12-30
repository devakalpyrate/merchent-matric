import { loadRows } from "./data";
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
} from "./metrics";

export type ToolSchema = {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: {
      type: "object";
      properties: Record<string, { type: string; description: string; enum?: string[] }>;
      required: string[];
    };
  };
};

const dateParams = {
  start: {
    type: "string",
    description: "Exact inclusive start date in YYYY-MM-DD format.",
  },
  end: {
    type: "string",
    description: "Exact inclusive end date in YYYY-MM-DD format.",
  },
  category: {
    type: "string",
    description: "Optional product category filter such as Outerwear, Tops, Bottoms, Knitwear, or Accessories.",
  },
};

export const metricTools: ToolSchema[] = [
  {
    type: "function",
    function: {
      name: "get_net_sales",
      description:
        "Answers how much revenue or total sales the store brought in over an exact date range, optionally for one product category, plus a daily sales chart.",
      parameters: {
        type: "object",
        properties: dateParams,
        required: ["start", "end"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_order_count",
      description:
        "Counts how many separate orders customers placed in an exact date range, optionally filtered by product category, with daily order volume.",
      parameters: {
        type: "object",
        properties: dateParams,
        required: ["start", "end"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_returns_report",
      description:
        "Shows how many items came back as returns, total refund dollars, and which products and customers returned items with their reasons, filtered by return date.",
      parameters: {
        type: "object",
        properties: dateParams,
        required: ["start", "end"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_repeat_customers",
      description:
        "Answers what share of customers came back to order 2 or more times in a date range, returning the repeat rate percentage, counts, and customer spend list.",
      parameters: {
        type: "object",
        properties: dateParams,
        required: ["start", "end"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_top_products",
      description:
        "Ranks best-selling products in an exact date range by revenue and by units sold, optionally filtered by product category.",
      parameters: {
        type: "object",
        properties: {
          ...dateParams,
          rankBy: {
            type: "string",
            description: "Whether to rank best sellers by revenue or units.",
            enum: ["revenue", "units"],
          },
        },
        required: ["start", "end"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_sales_by_channel",
      description:
        "Breaks down sales revenue and order counts across sales channels like Online Store, Shop app, Point of Sale, and Instagram for an exact date range.",
      parameters: {
        type: "object",
        properties: dateParams,
        required: ["start", "end"],
      },
    },
  },
];

export type ChartSeriesPoint = {
  label: string;
  value: number;
  secondary?: string;
};

export type ExecutedToolResult = {
  tool: string;
  args: { start: string; end: string; category?: string; rankBy?: string };
  summary: Record<string, unknown>;
  chart?: {
    kind: "line" | "bar";
    title: string;
    valuePrefix?: string;
    points: ChartSeriesPoint[];
  };
};

export function executeMetricTool(
  name: string,
  args: { start: string; end: string; category?: string; rankBy?: string },
): ExecutedToolResult {
  const rows = loadRows();
  const { start, end, category } = args;

  if (name === "get_net_sales") {
    const total = netSales(rows, start, end, category);
    const daily = salesOverTime(rows, start, end, category);
    return {
      tool: name,
      args,
      summary: { netSales: total ?? "No data", start, end, category: category ?? "All" },
      chart: daily.length
        ? {
            kind: "line",
            title: `Daily net sales (${start} to ${end})`,
            valuePrefix: "$",
            points: daily.map((d) => ({
              label: d.date.slice(5),
              value: d.sales,
              secondary: `${d.orders} orders`,
            })),
          }
        : undefined,
    };
  }

  if (name === "get_order_count") {
    const orders = orderCount(rows, start, end, category);
    const daily = salesOverTime(rows, start, end, category);
    return {
      tool: name,
      args,
      summary: { orderCount: orders ?? "No data", start, end, category: category ?? "All" },
      chart: daily.length
        ? {
            kind: "bar",
            title: `Orders per day (${start} to ${end})`,
            points: daily.map((d) => ({
              label: d.date.slice(5),
              value: d.orders,
              secondary: `$${d.sales.toFixed(2)}`,
            })),
          }
        : undefined,
    };
  }

  if (name === "get_returns_report") {
    const units = returnedUnits(rows, start, end, category);
    const refund = refundAmount(rows, start, end, category);
    const details = returnsBreakdown(rows, start, end, category);
    const byProduct = new Map<string, number>();
    for (const item of details) {
      byProduct.set(item.productTitle, (byProduct.get(item.productTitle) ?? 0) + item.units);
    }
    return {
      tool: name,
      args,
      summary: {
        returnedUnits: units ?? "No data",
        refundAmount: refund ?? "No data",
        returns: details,
        start,
        end,
        category: category ?? "All",
      },
      chart: details.length
        ? {
            kind: "bar",
            title: `Returned units by product (${start} to ${end})`,
            points: [...byProduct.entries()]
              .sort((a, b) => b[1] - a[1])
              .map(([label, value]) => ({ label, value })),
          }
        : undefined,
    };
  }

  if (name === "get_repeat_customers") {
    const rate = repeatCustomerRate(rows, start, end, category);
    return {
      tool: name,
      args,
      summary: rate
        ? { ...rate, start, end, category: category ?? "All" }
        : { repeatCustomerRate: "No data", start, end, category: category ?? "All" },
      chart: rate
        ? {
            kind: "bar",
            title: `Customer breakdown (${start} to ${end})`,
            points: [
              { label: "Repeat (2+ orders)", value: rate.repeat },
              { label: "One-time", value: rate.total - rate.repeat },
            ],
          }
        : undefined,
    };
  }

  if (name === "get_top_products") {
    const rankBy = args.rankBy === "units" ? "units" : "revenue";
    const ranked = [...topProducts(rows, start, end, category)].sort((a, b) =>
      rankBy === "units"
        ? b.units - a.units || b.revenue - a.revenue
        : b.revenue - a.revenue || b.units - a.units,
    );
    return {
      tool: name,
      args,
      summary: {
        rankBy,
        products: ranked.length ? ranked : "No data",
        start,
        end,
        category: category ?? "All",
      },
      chart: ranked.length
        ? {
            kind: "bar",
            title: `Top products by ${rankBy} (${start} to ${end})`,
            valuePrefix: rankBy === "revenue" ? "$" : "",
            points: ranked.slice(0, 6).map((p) => ({
              label: p.title,
              value: rankBy === "units" ? p.units : p.revenue,
              secondary: rankBy === "units" ? `$${p.revenue.toFixed(2)}` : `${p.units} units`,
            })),
          }
        : undefined,
    };
  }

  const channels = salesByChannel(rows, start, end, category);
  return {
    tool: "get_sales_by_channel",
    args,
    summary: {
      channels: channels.length ? channels : "No data",
      start,
      end,
      category: category ?? "All",
    },
    chart: channels.length
      ? {
          kind: "bar",
          title: `Sales by channel (${start} to ${end})`,
          valuePrefix: "$",
          points: channels.map((c) => ({
            label: c.channel,
            value: c.sales,
            secondary: `${c.orders} orders`,
          })),
        }
      : undefined,
  };
}
