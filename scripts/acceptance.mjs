const baseUrl = process.env.ACCEPTANCE_URL || "https://merchent-matric.vercel.app";

const cases = [
  {
    id: "AQ-01",
    question: "sales last 30 days online store only",
    expectedTools: ["get_net_sales"],
    expectedStart: "2025-09-30",
    expectedEnd: "2025-10-29",
    checkSummary: (s) => s.netSales === 1413.1,
  },
  {
    id: "AQ-02",
    question: "best sellers this season",
    expectedTools: ["get_top_products"],
    expectedStart: null,
    expectedEnd: null,
    checkSummary: (s) => Array.isArray(s.products) && s.products.length > 0,
  },
  {
    id: "AQ-03",
    question: "which jackets came back the most last week",
    expectedTools: ["get_returns_report"],
    expectedStart: "2025-10-20",
    expectedEnd: "2025-10-26",
    checkSummary: (s) => s.returnedUnits === 4 && s.refundAmount === 792.15,
  },
  {
    id: "AQ-04",
    question: "are repeat customers growing since summer",
    expectedTools: ["get_repeat_customers"],
    expectedStart: null,
    expectedEnd: null,
    checkSummary: (s) => typeof s.percent === "number",
  },
  {
    id: "AQ-05",
    question: "sales and returns on jackets last week",
    expectedTools: ["get_net_sales", "get_returns_report"],
    expectedStart: "2025-10-20",
    expectedEnd: "2025-10-26",
    checkSummary: (s) => s.netSales === 356.1 || s.returnedUnits === 4,
  },
  {
    id: "AQ-06",
    question: "top 5 hoodies in august",
    expectedTools: ["get_top_products"],
    expectedStart: "2025-08-01",
    expectedEnd: "2025-08-31",
    checkSummary: (s) => s.products !== undefined,
  },
  {
    id: "AQ-07",
    question: "what's my ad spend on Meta this month",
    expectedTools: [],
    expectedStart: null,
    expectedEnd: null,
    checkSummary: () => true,
  },
  {
    id: "AQ-08",
    question: "how are returns doing",
    expectedTools: ["get_returns_report"],
    expectedStart: null,
    expectedEnd: null,
    checkSummary: (s) => s.returnedUnits !== undefined,
  },
  {
    id: "AQ-09",
    question: "how much did i make since labor day",
    expectedTools: ["get_net_sales"],
    expectedStart: "2025-09-01",
    expectedEnd: null,
    checkSummary: (s) => typeof s.netSales === "number",
  },
  {
    id: "AQ-10",
    question: "how many ppl bought twice in october",
    expectedTools: ["get_repeat_customers"],
    expectedStart: "2025-10-01",
    expectedEnd: null,
    checkSummary: (s) => s.repeat === 1 && s.total === 12,
  },
  {
    id: "AQ-11",
    question: "what's selling rn",
    expectedTools: ["get_top_products"],
    expectedStart: null,
    expectedEnd: null,
    checkSummary: (s) => Array.isArray(s.products) && s.products.length > 0,
  },
  {
    id: "AQ-12",
    question: "return rate on boots lately?",
    expectedTools: ["get_returns_report"],
    expectedStart: null,
    expectedEnd: null,
    checkSummary: (s) => s.returnedUnits !== undefined,
  },
  {
    id: "AQ-13",
    question: "revenue by wk recently",
    expectedTools: ["get_net_sales"],
    expectedStart: null,
    expectedEnd: null,
    checkSummary: (s) => typeof s.netSales === "number",
  },
  {
    id: "AQ-14",
    question: "repeat buyers lately on beanies and scarves",
    expectedTools: ["get_repeat_customers"],
    expectedStart: null,
    expectedEnd: null,
    checkSummary: (s) => s.repeat !== undefined || s.repeatCustomerRate === "No data",
  },
  {
    id: "AQ-15",
    question: "which sweaters sell best",
    expectedTools: ["get_top_products"],
    expectedStart: null,
    expectedEnd: null,
    checkSummary: (s) => Array.isArray(s.products) && s.products.length > 0,
  },
  {
    id: "AQ-16",
    question: "top return reasons for jakets in september",
    expectedTools: ["get_returns_report"],
    expectedStart: "2025-09-01",
    expectedEnd: "2025-09-30",
    checkSummary: (s) => s.returnedUnits !== undefined,
  },
  {
    id: "AQ-17",
    question: "whats my pos vs online split",
    expectedTools: ["get_sales_by_channel"],
    expectedStart: null,
    expectedEnd: null,
    checkSummary: (s) => Array.isArray(s.channels) && s.channels.length > 0,
  },
  {
    id: "AQ-18",
    question: "repeat customer share",
    expectedTools: ["get_repeat_customers"],
    expectedStart: null,
    expectedEnd: null,
    checkSummary: (s) => typeof s.percent === "number",
  },
  {
    id: "AQ-19",
    question: "refunds been bad lately?",
    expectedTools: ["get_returns_report"],
    expectedStart: null,
    expectedEnd: null,
    checkSummary: (s) => s.refundAmount !== undefined,
  },
  {
    id: "AQ-20",
    question: "how many fleece vests do i have left in stock",
    expectedTools: [],
    expectedStart: null,
    expectedEnd: null,
    checkSummary: () => true,
  },
];

const isoDate = /^\d{4}-\d{2}-\d{2}$/;

async function runCase(c) {
  const started = Date.now();
  const res = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: c.question }),
  });

  if (!res.ok || !res.body) {
    return { ok: false, reason: `HTTP ${res.status}`, elapsed: (Date.now() - started) / 1000 };
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let toolResult = null;
  let text = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const event = JSON.parse(trimmed.slice(5).trim());
      if (event.type === "tool_result") toolResult = event.payload;
      if (event.type === "delta") text += event.text;
    }
  }

  const elapsed = (Date.now() - started) / 1000;

  if (c.expectedTools.length === 0) {
    const ok = !toolResult && text.trim().length > 0;
    return {
      ok,
      tool: "none",
      dates: "n/a",
      elapsed,
      reason: ok ? "out-of-scope handled" : `unexpected tool ${toolResult?.tool}`,
    };
  }

  if (!toolResult) {
    return { ok: false, tool: "none", dates: "n/a", elapsed, reason: "no tool called" };
  }

  const toolOk = c.expectedTools.includes(toolResult.tool);
  const start = toolResult.args?.start ?? "";
  const end = toolResult.args?.end ?? "";
  const datesFormatOk = isoDate.test(start) && isoDate.test(end);
  const startOk = !c.expectedStart || start === c.expectedStart;
  const endOk = !c.expectedEnd || end === c.expectedEnd;
  const summaryOk = c.checkSummary(toolResult.summary ?? {});
  const ok = toolOk && datesFormatOk && startOk && endOk && summaryOk;

  return {
    ok,
    tool: toolResult.tool,
    dates: `${start}..${end}`,
    elapsed,
    reason: ok
      ? "matched"
      : `toolOk=${toolOk} datesOk=${datesFormatOk && startOk && endOk} summaryOk=${summaryOk}`,
  };
}

let passed = 0;
for (const c of cases) {
  const result = await runCase(c);
  if (result.ok) passed += 1;
  const tag = result.ok ? "PASS" : "FAIL";
  console.log(
    `[${tag}] ${c.id} | ${result.tool} | ${result.dates} | ${result.elapsed.toFixed(2)}s | ${result.reason}`,
  );
}

console.log(`\nSummary: ${passed}/${cases.length} passed against ${baseUrl}`);
if (passed < 18) {
  process.exitCode = 1;
}
