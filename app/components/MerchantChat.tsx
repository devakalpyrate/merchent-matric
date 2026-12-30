"use client";

import { useEffect, useState } from "react";
import type { ExecutedToolResult } from "../../lib/tools";

type ChatEntry = {
  id: string;
  question: string;
  answer: string;
  toolResult: ExecutedToolResult | null;
  createdAt: string;
};

const STORAGE_KEY = "merchant-metrics-chat-history-v1";

const sampleQuestions = [
  "Which jackets came back as returns last week?",
  "Top products by revenue Oct 1 to Oct 15",
  "Are repeat customers growing this month?",
  "Sales per day last 14 days",
];

export function MerchantChat() {
  const [question, setQuestion] = useState("");
  const [history, setHistory] = useState<ChatEntry[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as ChatEntry[];
        if (Array.isArray(parsed)) {
          setHistory(parsed);
        }
      }
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
    } catch {
      return;
    }
  }, [history, hydrated]);

  async function ask(promptText: string) {
    const clean = promptText.trim();
    if (!clean || loading) return;

    const entryId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const newEntry: ChatEntry = {
      id: entryId,
      question: clean,
      answer: "",
      toolResult: null,
      createdAt: new Date().toISOString(),
    };

    setLoading(true);
    setError(null);
    setQuestion("");
    setHistory((prev) => [newEntry, ...prev]);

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
            setHistory((prev) =>
              prev.map((item) =>
                item.id === entryId ? { ...item, toolResult: event.payload } : item,
              ),
            );
          } else if (event.type === "delta") {
            setHistory((prev) =>
              prev.map((item) =>
                item.id === entryId
                  ? { ...item, answer: item.answer + event.text }
                  : item,
              ),
            );
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reach chat route.");
      setHistory((prev) =>
        prev.filter((item) => item.id !== entryId || item.answer || item.toolResult),
      );
    } finally {
      setLoading(false);
    }
  }

  function clearHistory() {
    setHistory([]);
    setError(null);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      return;
    }
  }

  return (
    <div className="chat-stack">
      <section className="chat-panel animate-in" style={{ animationDelay: "60ms" }}>
        <div className="chart-header">
          <div>
            <p className="card-label">Ask your store data</p>
            <p className="chart-subtitle">
              Chats and chart results are saved automatically in your browser
            </p>
          </div>
          {history.length > 0 && (
            <button type="button" className="chip chat-chip" onClick={clearHistory}>
              Clear history ({history.length})
            </button>
          )}
        </div>

        <div className="chat-prompts">
          {sampleQuestions.map((q) => (
            <button
              key={q}
              type="button"
              className="chip chat-chip"
              onClick={() => void ask(q)}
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
      </section>

      {history.map((entry) => {
        const maxChartVal = entry.toolResult?.chart
          ? Math.max(...entry.toolResult.chart.points.map((p) => p.value), 1)
          : 1;

        return (
          <article key={entry.id} className="chat-panel animate-in">
            <div className="chat-entry-head">
              <p className="chat-question">{entry.question}</p>
              <span className="chart-hint">
                {new Date(entry.createdAt).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>

            {entry.toolResult && (
              <div className="chat-result">
                <div className="chat-tool-meta">
                  <span className="customer-badge">{entry.toolResult.tool}</span>
                  <span className="date-pill">
                    {entry.toolResult.args.start} to {entry.toolResult.args.end}
                  </span>
                  {entry.toolResult.args.category && (
                    <span className="chip">{entry.toolResult.args.category}</span>
                  )}
                </div>

                {entry.toolResult.chart && (
                  <div className="chat-chart">
                    <p className="bar-name">{entry.toolResult.chart.title}</p>
                    <div className="bar-list">
                      {entry.toolResult.chart.points.map((pt, idx) => (
                        <div key={pt.label} className="bar-item">
                          <div className="bar-meta">
                            <span className="bar-name">{pt.label}</span>
                            <span className="bar-stat">
                              {entry.toolResult?.chart?.valuePrefix ?? ""}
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

            {entry.answer && <p className="chat-answer">{entry.answer}</p>}
          </article>
        );
      })}
    </div>
  );
}
