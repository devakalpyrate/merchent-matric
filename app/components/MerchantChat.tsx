"use client";

import { useEffect, useRef, useState } from "react";
import type { ExecutedToolResult } from "../../lib/tools";
import { ChartLoadingState } from "./ChartLoadingState";
import { LatexText } from "./LatexText";
import { PlainXYGraph } from "./PlainXYGraph";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  toolResult?: ExecutedToolResult | null;
  createdAt: string;
};

type ChatSession = {
  id: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: string;
};

const SESSIONS_KEY = "merchant-metrics-sessions-v1";
const MEMORY_KEY = "merchant-metrics-memory-v1";

const sampleQuestions = [
  "which jackets came back the most last week",
  "sales last 30 days online store only",
  "how many ppl bought twice in october",
  "whats my pos vs online split",
  "what's my ad spend on Meta this month",
];

function createEmptySession(): ChatSession {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: "New chat",
    messages: [],
    updatedAt: new Date().toISOString(),
  };
}

export function MerchantChat() {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeId, setActiveId] = useState<string>("");
  const [memory, setMemory] = useState<string[]>([]);
  const [memoryInput, setMemoryInput] = useState("");
  const [question, setQuestion] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [streamStage, setStreamStage] = useState<string>("parsing");
  const [error, setError] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    try {
      const savedSessions = window.localStorage.getItem(SESSIONS_KEY);
      if (savedSessions) {
        const parsed = JSON.parse(savedSessions) as ChatSession[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setSessions(parsed);
          setActiveId(parsed[0].id);
        } else {
          const fresh = createEmptySession();
          setSessions([fresh]);
          setActiveId(fresh.id);
        }
      } else {
        const fresh = createEmptySession();
        setSessions([fresh]);
        setActiveId(fresh.id);
      }

      const savedMemory = window.localStorage.getItem(MEMORY_KEY);
      if (savedMemory) {
        const parsedMem = JSON.parse(savedMemory) as string[];
        if (Array.isArray(parsedMem)) {
          setMemory(parsedMem);
        }
      }
    } catch {
      const fresh = createEmptySession();
      setSessions([fresh]);
      setActiveId(fresh.id);
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions));
    } catch {
      return;
    }
  }, [sessions, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(MEMORY_KEY, JSON.stringify(memory));
    } catch {
      return;
    }
  }, [memory, hydrated]);

  const activeSession =
    sessions.find((s) => s.id === activeId) ?? sessions[0] ?? null;

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeSession?.messages.length]);

  function startNewChat() {
    const existingEmpty = sessions.find((s) => s.messages.length === 0);
    if (existingEmpty) {
      setActiveId(existingEmpty.id);
      setSidebarOpen(false);
      return;
    }
    const fresh = createEmptySession();
    setSessions((prev) => [fresh, ...prev]);
    setActiveId(fresh.id);
    setError(null);
    setSidebarOpen(false);
  }

  function deleteSession(id: string) {
    setSessions((prev) => {
      const remaining = prev.filter((s) => s.id !== id);
      if (!remaining.length) {
        const fresh = createEmptySession();
        setActiveId(fresh.id);
        return [fresh];
      }
      if (activeId === id) {
        setActiveId(remaining[0].id);
      }
      return remaining;
    });
  }

  function addMemoryNote() {
    const clean = memoryInput.trim();
    if (!clean) return;
    setMemory((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    setMemoryInput("");
  }

  function removeMemoryNote(index: number) {
    setMemory((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function ask(promptText: string) {
    const clean = promptText.trim();
    if (!clean || loading || !activeSession) return;

    const targetSessionId = activeSession.id;
    const now = new Date().toISOString();
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: clean,
      createdAt: now,
    };
    const assistantMsgId = `a-${Date.now() + 1}`;
    const assistantMsg: ChatMessage = {
      id: assistantMsgId,
      role: "assistant",
      content: "",
      toolResult: null,
      createdAt: now,
    };

    const priorTurns = activeSession.messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setStreamStage("parsing");
    setError(null);
    setQuestion("");

    setSessions((prev) =>
      prev.map((s) =>
        s.id === targetSessionId
          ? {
              ...s,
              title: s.messages.length === 0 ? clean.slice(0, 42) : s.title,
              messages: [...s.messages, userMsg, assistantMsg],
              updatedAt: now,
            }
          : s,
      ),
    );

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          messages: [...priorTurns, { role: "user", content: clean }],
          memory,
        }),
      });

      if (!response.ok || !response.body) {
        const err = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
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
            | { type: "status"; stage: string }
            | { type: "tool_result"; payload: ExecutedToolResult }
            | { type: "delta"; text: string }
            | { type: "done" };
          if (event.type === "status") {
            setStreamStage(event.stage);
          } else if (event.type === "tool_result") {
            setSessions((prev) =>
              prev.map((s) =>
                s.id === targetSessionId
                  ? {
                      ...s,
                      messages: s.messages.map((m) =>
                        m.id === assistantMsgId
                          ? { ...m, toolResult: event.payload }
                          : m,
                      ),
                    }
                  : s,
              ),
            );
          } else if (event.type === "delta") {
            setSessions((prev) =>
              prev.map((s) =>
                s.id === targetSessionId
                  ? {
                      ...s,
                      messages: s.messages.map((m) =>
                        m.id === assistantMsgId
                          ? { ...m, content: m.content + event.text }
                          : m,
                      ),
                    }
                  : s,
              ),
            );
          }
        }
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      setError(
        err instanceof Error ? err.message : "Failed to reach chat route.",
      );
      setSessions((prev) =>
        prev.map((s) =>
          s.id === targetSessionId
            ? {
                ...s,
                messages: s.messages.filter(
                  (m) =>
                    m.id !== assistantMsgId ||
                    Boolean(m.content || m.toolResult),
                ),
              }
            : s,
        ),
      );
    } finally {
      abortRef.current = null;
      setLoading(false);
    }
  }

  return (
    <div className="chatbot-shell">
      <aside className={`chatbot-sidebar ${sidebarOpen ? "is-open" : ""}`}>
        <button type="button" className="new-chat-btn" onClick={startNewChat}>
          + New chat
        </button>

        <div className="sidebar-section">
          <p className="sidebar-label">Chat &amp; chart history</p>
          <div className="session-list">
            {sessions.map((s) => {
              const chartCount = s.messages.filter(
                (m) => m.toolResult?.chart,
              ).length;
              return (
                <div
                  key={s.id}
                  className={`session-item ${s.id === activeSession?.id ? "is-active" : ""}`}
                >
                  <button
                    type="button"
                    className="session-select"
                    onClick={() => {
                      setActiveId(s.id);
                      setSidebarOpen(false);
                    }}
                  >
                    {s.title}
                  </button>
                  {chartCount > 0 && (
                    <span className="session-chart-tag">
                      {chartCount} {chartCount === 1 ? "chart" : "charts"}
                    </span>
                  )}
                  <button
                    type="button"
                    className="session-delete"
                    aria-label="Delete chat"
                    onClick={() => deleteSession(s.id)}
                  >
                    ×
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="sidebar-section sidebar-memory">
          <p className="sidebar-label">Store memory ({memory.length})</p>
          <form
            className="memory-form"
            onSubmit={(e) => {
              e.preventDefault();
              addMemoryNote();
            }}
          >
            <input
              type="text"
              className="memory-input"
              placeholder="Add preference or note..."
              value={memoryInput}
              onChange={(e) => setMemoryInput(e.target.value)}
            />
            <button type="submit" className="memory-add">
              Save
            </button>
          </form>
          <div className="memory-list">
            {memory.length === 0 ? (
              <p className="memory-empty">
                Saved notes persist in browser storage and guide every reply.
              </p>
            ) : (
              memory.map((note, idx) => (
                <div key={`${note}-${idx}`} className="memory-item">
                  <span>{note}</span>
                  <button
                    type="button"
                    className="session-delete"
                    aria-label="Remove memory"
                    onClick={() => removeMemoryNote(idx)}
                  >
                    ×
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </aside>

      <section className="chatbot-main">
        <div className="chatbot-topbar">
          <button
            type="button"
            className="chip chat-chip sidebar-toggle"
            onClick={() => setSidebarOpen((prev) => !prev)}
          >
            {sidebarOpen ? "Close history" : "History & Memory"}
          </button>
          <span className="chart-hint">
            {activeSession?.title || "New chat"} · Auto-saved in browser
          </span>
        </div>

        <div className="chatbot-thread">
          {!activeSession || activeSession.messages.length === 0 ? (
            <div className="chatbot-empty">
              <p className="eyebrow">Merchant AI Assistant</p>
              <h2>Ask anything about your store orders</h2>
              <p className="chart-subtitle">
                Pick a starter question or type your own. Conversations and
                memory stay saved in your browser.
              </p>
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
            </div>
          ) : (
            activeSession.messages.map((msg) => (
              <div
                key={msg.id}
                className={`msg-row ${msg.role === "user" ? "msg-user" : "msg-assistant"}`}
              >
                {msg.role === "user" ? (
                  <div className="bubble-user">{msg.content}</div>
                ) : (
                  <div className="bubble-assistant">
                    {msg.toolResult && (
                      <div className="msg-tool-block">
                        <div className="chat-tool-meta">
                          <span className="customer-badge">
                            {msg.toolResult.tool}
                          </span>
                          <span className="date-pill">
                            {msg.toolResult.args.start} to{" "}
                            {msg.toolResult.args.end}
                          </span>
                          {msg.toolResult.args.category && (
                            <span className="chip">
                              {msg.toolResult.args.category}
                            </span>
                          )}
                        </div>
                        {msg.toolResult.chart && (
                          <PlainXYGraph
                            kind={msg.toolResult.chart.kind}
                            title={msg.toolResult.chart.title}
                            xLabel={msg.toolResult.chart.xLabel}
                            yLabel={msg.toolResult.chart.yLabel}
                            valuePrefix={msg.toolResult.chart.valuePrefix}
                            highlightLabel={msg.toolResult.chart.highlightLabel}
                            highlightNote={msg.toolResult.chart.highlightNote}
                            points={msg.toolResult.chart.points}
                          />
                        )}
                      </div>
                    )}
                    {msg.content ? (
                      <>
                        <LatexText content={msg.content} />
                        {loading &&
                          msg.id ===
                            activeSession.messages[
                              activeSession.messages.length - 1
                            ]?.id && <span className="stream-cursor" />}
                      </>
                    ) : (
                      loading && (
                        <ChartLoadingState
                          hasChart={Boolean(msg.toolResult)}
                          stage={streamStage}
                        />
                      )
                    )}
                  </div>
                )}
              </div>
            ))
          )}
          <div ref={threadEndRef} />
        </div>

        <div className="chatbot-composer">
          {error && <p className="chat-error">{error}</p>}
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
              placeholder="Ask a follow-up or new store question..."
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
            <button type="submit" className="chat-submit" disabled={loading}>
              {loading ? "Streaming..." : "Send"}
            </button>
            {loading && (
              <button
                type="button"
                className="chip chat-chip"
                onClick={() => abortRef.current?.abort()}
              >
                Stop
              </button>
            )}
          </form>
        </div>
      </section>
    </div>
  );
}
