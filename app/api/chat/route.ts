import { runFallbackResponse } from "../../../lib/fallback";
import { executeMetricTool, metricTools, type ToolArgs } from "../../../lib/tools";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const DEFAULT_MODEL = "openrouter/free";

const BASE_SYSTEM_PROMPT = [
  "You are a concise Shopify merchant analytics assistant.",
  "Today is 2025-10-29 (Wednesday). Weeks run Monday to Sunday.",
  "Available data spans 2025-05-01 to 2025-10-29.",
  "Categories in the catalog: Outerwear (jackets, parkas, coats), Knitwear (sweaters, cardigans), Accessories (beanies, gloves), Tops (tees, shirts), Bottoms (jeans, chinos).",
  "Channels in the catalog: Online Store, Shop app, Point of Sale, Instagram.",
  "Convert any date phrase into exact YYYY-MM-DD start and end dates and make exactly one tool call.",
  "If a date is vague or missing (e.g. 'lately', 'recently', 'rn', or omitted), default to 2025-09-30 to 2025-10-29; for 'this season' or 'since summer', use 2025-05-01 to 2025-10-29.",
  "If a question asks for out-of-scope data not in order history (such as Meta/Instagram ad spend, ROAS, or remaining inventory stock levels), do NOT call any tool and do NOT invent a chart—state clearly that only order, sales, return, channel, and customer history are available.",
  "If the tool returns 'No data', say 'No data' rather than inventing 0.",
  "Use LaTeX ($...$ for inline formulas/values and $$...$$ for key calculations) when explaining metrics.",
  "Choose chartType wisely: use 'line' for trends over dates, 'bar' for comparing ranked products or counts, and 'pie' for share/composition comparisons (such as repeat vs one-time customers or sales by channel).",
  "When there is a standout peak, drop, or key item, set highlightLabel and highlightNote so the graph pins and calls out that point or bar.",
].join(" ");

type ChatTurn = {
  role: "user" | "assistant";
  content: string;
};

type OpenRouterChoice = {
  message?: {
    content?: string | null;
    tool_calls?: Array<{
      id: string;
      type: "function";
      function: { name: string; arguments: string };
    }>;
  };
};

export async function POST(request: Request) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: "Missing OPENROUTER_API_KEY environment variable." },
      { status: 500 },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    message?: string;
    messages?: ChatTurn[];
    memory?: string[];
  } | null;

  const history: ChatTurn[] = Array.isArray(body?.messages)
    ? body.messages
        .filter(
          (m) =>
            (m.role === "user" || m.role === "assistant") &&
            typeof m.content === "string" &&
            m.content.trim().length > 0,
        )
        .slice(-10)
    : [];

  const fallbackMessage = body?.message?.trim();
  if (!history.length && fallbackMessage) {
    history.push({ role: "user", content: fallbackMessage });
  }

  if (!history.length) {
    return Response.json({ error: "Message is required." }, { status: 400 });
  }

  const memoryNotes = Array.isArray(body?.memory)
    ? body.memory.map((m) => m.trim()).filter(Boolean)
    : [];

  const systemPrompt = memoryNotes.length
    ? `${BASE_SYSTEM_PROMPT} Saved merchant memory/preferences: ${memoryNotes.join(" | ")}`
    : BASE_SYSTEM_PROMPT;

  const model = process.env.OPENROUTER_MODEL || DEFAULT_MODEL;
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  };

  const conversationMessages = [
    { role: "system" as const, content: systemPrompt },
    ...history,
  ];

  const firstRes = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model,
      tools: metricTools,
      parallel_tool_calls: false,
      messages: conversationMessages,
    }),
  });

  if (!firstRes.ok) {
    if (firstRes.status === 429) {
      const lastQuestion = history[history.length - 1]?.content ?? "";
      const fallback = runFallbackResponse(lastQuestion);
      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        start(controller) {
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ type: "status", stage: "querying" })}\n\n`,
            ),
          );
          if (fallback.toolResult) {
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({ type: "tool_result", payload: fallback.toolResult })}\n\n`,
              ),
            );
          }
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ type: "status", stage: "streaming" })}\n\n`,
            ),
          );
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ type: "delta", text: `${fallback.text}\n\n*(Deterministic fallback active: OpenRouter daily free-tier limit reached)*` })}\n\n`,
            ),
          );
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "done" })}\n\n`));
          controller.close();
        },
      });
      return new Response(stream, {
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
        },
      });
    }
    const errText = await firstRes.text();
    return Response.json(
      { error: `OpenRouter error (${firstRes.status}): ${errText}` },
      { status: 502 },
    );
  }

  const firstJson = (await firstRes.json()) as { choices?: OpenRouterChoice[] };
  const assistantMsg = firstJson.choices?.[0]?.message;
  const toolCall = assistantMsg?.tool_calls?.[0];

  const encoder = new TextEncoder();

  if (!toolCall) {
    const fallbackText = assistantMsg?.content || "I could not match that to a metric.";
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ type: "delta", text: fallbackText })}\n\n`),
        );
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "done" })}\n\n`));
        controller.close();
      },
    });
    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
      },
    });
  }

  let parsedArgs: ToolArgs = {
    start: "2025-10-20",
    end: "2025-10-26",
  };
  try {
    parsedArgs = JSON.parse(toolCall.function.arguments);
  } catch {
    parsedArgs = { start: "2025-10-20", end: "2025-10-26" };
  }

  const toolResult = executeMetricTool(toolCall.function.name, parsedArgs);

  const secondRes = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model,
      stream: true,
      messages: [
        ...conversationMessages,
        {
          role: "assistant",
          content: assistantMsg?.content ?? null,
          tool_calls: [toolCall],
        },
        {
          role: "tool",
          tool_call_id: toolCall.id,
          content: JSON.stringify(toolResult.summary),
        },
      ],
    }),
  });

  if (!secondRes.ok || !secondRes.body) {
    const errText = await secondRes.text();
    return Response.json(
      { error: `OpenRouter stream error (${secondRes.status}): ${errText}` },
      { status: 502 },
    );
  }

  const upstreamReader = secondRes.body.getReader();
  const decoder = new TextDecoder();

  const stream = new ReadableStream({
    async start(controller) {
      controller.enqueue(
        encoder.encode(
          `data: ${JSON.stringify({ type: "status", stage: "querying" })}\n\n`,
        ),
      );
      controller.enqueue(
        encoder.encode(
          `data: ${JSON.stringify({ type: "tool_result", payload: toolResult })}\n\n`,
        ),
      );
      controller.enqueue(
        encoder.encode(
          `data: ${JSON.stringify({ type: "status", stage: "streaming" })}\n\n`,
        ),
      );

      let buffer = "";
      try {
        while (true) {
          const { done, value } = await upstreamReader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith("data:")) continue;
            const data = trimmed.slice(5).trim();
            if (data === "[DONE]") continue;
            try {
              const parsed = JSON.parse(data) as {
                choices?: Array<{ delta?: { content?: string } }>;
              };
              const text = parsed.choices?.[0]?.delta?.content;
              if (text) {
                controller.enqueue(
                  encoder.encode(`data: ${JSON.stringify({ type: "delta", text })}\n\n`),
                );
              }
            } catch {
              continue;
            }
          }
        }
      } finally {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "done" })}\n\n`));
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
    },
  });
}
