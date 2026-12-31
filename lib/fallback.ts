import { toRange } from "./dates";
import { executeMetricTool, type ExecutedToolResult } from "./tools";

const TODAY = "2025-10-29";

function detectDates(q: string): { start: string; end: string } {
  if (/last week|last wk/i.test(q)) return toRange("last week", TODAY);
  if (/this week/i.test(q)) return toRange("this week", TODAY);
  if (/last month/i.test(q)) return toRange("last month", TODAY);
  if (/this month|october/i.test(q)) return toRange("this month", TODAY);
  if (/september|sept/i.test(q)) return { start: "2025-09-01", end: "2025-09-30" };
  if (/august/i.test(q)) return { start: "2025-08-01", end: "2025-08-31" };
  if (/oct 1 to oct 15/i.test(q)) return { start: "2025-10-01", end: "2025-10-15" };
  if (/this season|since summer|may/i.test(q)) return { start: "2025-05-01", end: TODAY };
  if (/labor day/i.test(q)) return { start: "2025-09-01", end: TODAY };
  return { start: "2025-09-30", end: TODAY };
}

function detectCategory(q: string): string | undefined {
  if (/jacket|parka|puffer|coat|outerwear/i.test(q)) return "Outerwear";
  if (/sweater|cardigan|knitwear/i.test(q)) return "Knitwear";
  if (/beanie|scarf|scarves|glove|accessories/i.test(q)) return "Accessories";
  if (/tee|shirt|tops/i.test(q)) return "Tops";
  if (/jean|chino|bottoms/i.test(q)) return "Bottoms";
  return undefined;
}

function detectChannel(q: string): string | undefined {
  if (/online store only/i.test(q)) return "Online Store";
  if (/shop app/i.test(q)) return "Shop app";
  if (/instagram/i.test(q)) return "Instagram";
  return undefined;
}

export function runFallbackResponse(question: string): {
  toolResult: ExecutedToolResult | null;
  text: string;
} {
  if (/ad spend|roas|meta|left in stock|inventory/i.test(question)) {
    return {
      toolResult: null,
      text: "This dataset only tracks order, sales, return, channel, and customer history (`data/orders.csv`)—ad spend and real-time inventory stock levels are not available.",
    };
  }

  const { start, end } = detectDates(question);
  const category = detectCategory(question);
  const channel = detectChannel(question);

  if (/return|refund|came back/i.test(question)) {
    const toolResult = executeMetricTool("get_returns_report", {
      start,
      end,
      category,
      chartType: "bar",
    });
    const units = toolResult.summary.returnedUnits;
    const refund = toolResult.summary.refundAmount;
    const text =
      units === "No data"
        ? `No returns were recorded between ${start} and ${end}.`
        : `From **${start}** to **${end}**, **${units}** units were returned for a total refund of **$${refund}**.`;
    return { toolResult, text };
  }

  if (/repeat|twice|2nd time|returning customer/i.test(question)) {
    const toolResult = executeMetricTool("get_repeat_customers", {
      start,
      end,
      category,
      chartType: "pie",
    });
    const s = toolResult.summary as {
      percent?: number;
      repeat?: number;
      total?: number;
      repeatCustomerRate?: string;
    };
    const text =
      s.repeatCustomerRate === "No data"
        ? `No customer orders were recorded between ${start} and ${end}.`
        : `From **${start}** to **${end}**, the repeat customer rate was **${s.percent}%** (**${s.repeat}** of **${s.total}** customers ordered 2+ times).`;
    return { toolResult, text };
  }

  if (/channel|pos vs online|split/i.test(question)) {
    const toolResult = executeMetricTool("get_sales_by_channel", {
      start,
      end,
      category,
      chartType: "pie",
    });
    return {
      toolResult,
      text: `Here is the sales channel split from **${start}** to **${end}**.`,
    };
  }

  if (/top|best seller|selling|sold best/i.test(question)) {
    const rankBy = /units/i.test(question) ? "units" : "revenue";
    const toolResult = executeMetricTool("get_top_products", {
      start,
      end,
      category,
      rankBy,
      chartType: "bar",
    });
    return {
      toolResult,
      text: `Here are the top products ranked by **${rankBy}** from **${start}** to **${end}**.`,
    };
  }

  if (/how many orders|order count/i.test(question)) {
    const toolResult = executeMetricTool("get_order_count", {
      start,
      end,
      category,
      channel,
      chartType: "bar",
    });
    return {
      toolResult,
      text: `Order count from **${start}** to **${end}**: **${toolResult.summary.orderCount}**.`,
    };
  }

  const toolResult = executeMetricTool("get_net_sales", {
    start,
    end,
    category,
    channel,
    chartType: "line",
  });
  const total = toolResult.summary.netSales;
  const text =
    total === "No data"
      ? `No sales were recorded between ${start} and ${end}.`
      : `Net sales from **${start}** to **${end}** totaled **$${total}**.`;
  return { toolResult, text };
}
