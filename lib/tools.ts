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
        "Use this when a merchant asks for total revenue, daily or weekly sales trends, or what happened to sales over a period, filtered by order date.",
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
        "Use this when a merchant asks how many separate orders came in over a date range or wants daily order counts, filtered by order date.",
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
        "Use this when a merchant asks which parkas, puffers, or other products had the most returns by product, how many items came back as returns, or total refund dollars by return date.",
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
        "Use this when a merchant asks if repeat customers are growing, how many customers came back to order a second time, or what share of buyers are returning, returning both a percentage and exact customer counts.",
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
        "Use this when a merchant asks what sold best, which products are top sellers by revenue or units, or what to reorder before BFCM, filtered by order date.",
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
        "Use this when a merchant asks which sales channel—Online Store, Shop app, Point of Sale, or Instagram—brought in the most revenue or orders, filtered by order date.",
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
    xLabel: string;
    yLabel: string;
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
            xLabel: "Order date",
            yLabel: "Net sales ($)",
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
            xLabel: "Order date",
            yLabel: "Orders",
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
            xLabel: "Product",
            yLabel: "Returned units",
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
            xLabel: "Customer group",
            yLabel: "Customers",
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
            xLabel: "Product",
            yLabel: rankBy === "revenue" ? "Revenue ($)" : "Units sold",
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
          xLabel: "Sales channel",
          yLabel: "Revenue ($)",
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
