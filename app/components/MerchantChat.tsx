"use client";

import { useState } from "react";
import type { ExecutedToolResult } from "../../lib/tools";

const sampleQuestions = [
  "Which jackets came back as returns last week?",
  "Top products by revenue Oct 1 to Oct 15",
  "Are repeat customers growing this month?",
  "Sales per day last 14 days",
];

export function MerchantChat() {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [toolResult, setToolResult] = useState<ExecutedToolResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function ask(promptText: string) {
    const clean = promptText.trim();
    if (!clean || loading) return;

    setLoading(true);
    setError(null);
    setAnswer("");
    setToolResult(null);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: clean }),
      });

      if (!response.ok || !response.body) {
        const err = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(err?.error || `Request failed (${response.status})`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;
          const event = JSON.parse(trimmed.slice(5).trim()) as
            | { type: "tool_result"; payload: ExecutedToolResult }
            | { type: "delta"; text: string }
            | { type: "done" };
          if (event.type === "tool_result") {
            setToolResult(event.payload);
          } else if (event.type === "delta") {
            setAnswer((prev) => prev + event.text);
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reach chat route.");
    } finally {
      setLoading(false);
    }
  }

  const maxChartVal = toolResult?.chart
    ? Math.max(...toolResult.chart.points.map((p) => p.value), 1)
    : 1;

  return (
    <section className="chat-panel animate-in" style={{ animationDelay: "580ms" }}>
      <div className="chart-header">
        <div>
          <p className="card-label">Ask your store data</p>
          <p className="chart-subtitle">
            Natural-language reports powered by OpenRouter with exact dates
          </p>
        </div>
      </div>

      <div className="chat-prompts">
        {sampleQuestions.map((q) => (
          <button
            key={q}
            type="button"
            className="chip chat-chip"
            onClick={() => {
              setQuestion(q);
              void ask(q);
            }}
          >
            {q}
          </button>
        ))}
      </div>

      <form
        className="chat-form"
        onSubmit={(e) => {
          e.preventDefault();
          void ask(question);
        }}
      >
        <input
          type="text"
          className="chat-input"
          placeholder="Ask about sales, returns, top products, or repeat customers..."
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
        />
        <button type="submit" className="chat-submit" disabled={loading}>
          {loading ? "Thinking..." : "Ask"}
        </button>
      </form>

      {error && <p className="chat-error">{error}</p>}

      {toolResult && (
        <div className="chat-result">
          <div className="chat-tool-meta">
            <span className="customer-badge">{toolResult.tool}</span>
            <span className="date-pill">
              {toolResult.args.start} to {toolResult.args.end}
            </span>
            {toolResult.args.category && (
              <span className="chip">{toolResult.args.category}</span>
            )}
          </div>

          {toolResult.chart && (
            <div className="chat-chart">
              <p className="bar-name">{toolResult.chart.title}</p>
              <div className="bar-list">
                {toolResult.chart.points.map((pt, idx) => (
                  <div key={pt.label} className="bar-item">
                    <div className="bar-meta">
                      <span className="bar-name">{pt.label}</span>
                      <span className="bar-stat">
                        {toolResult.chart?.valuePrefix ?? ""}
                        {pt.value}
                        {pt.secondary ? ` · ${pt.secondary}` : ""}
                      </span>
                    </div>
                    <div className="bar-track">
                      <div
                        className="bar-fill"
                        style={{
                          width: `${Math.max((pt.value / maxChartVal) * 100, 6)}%`,
                          animationDelay: `${idx * 60}ms`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {answer && <p className="chat-answer">{answer}</p>}
    </section>
  );
}
