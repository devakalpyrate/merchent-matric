"use client";

export function ChartLoadingState({
  hasChart,
  stage = "parsing",
}: {
  hasChart: boolean;
  stage?: string;
}) {
  const label = hasChart
    ? "Chart ready — streaming AI summary..."
    : stage === "querying"
      ? "Querying CSV rows & building graph..."
      : "Translating dates & selecting metric tool...";

  return (
    <div className="chart-loading" role="status" aria-live="polite">
      <div className="loading-head">
        <span className="pulse-dot" />
        <span>{label}</span>
      </div>
      <div className="sse-steps">
        <span className={`sse-step ${!hasChart ? "is-active" : "is-done"}`}>
          1. Parse dates
        </span>
        <span
          className={`sse-step ${
            stage === "querying"
              ? "is-active"
              : hasChart
                ? "is-done"
                : ""
          }`}
        >
          2. Run CSV tool
        </span>
        <span className={`sse-step ${hasChart ? "is-active" : ""}`}>
          3. Stream chart &amp; reply
        </span>
      </div>
      {!hasChart && (
        <div className="loading-skeleton">
          <div className="skeleton-badges">
            <span className="skeleton-pill" />
            <span className="skeleton-pill skeleton-pill-wide" />
          </div>
          <div className="skeleton-graph">
            <span className="skeleton-bar" style={{ height: "42%" }} />
            <span className="skeleton-bar" style={{ height: "78%" }} />
            <span className="skeleton-bar" style={{ height: "56%" }} />
            <span className="skeleton-bar" style={{ height: "92%" }} />
            <span className="skeleton-bar" style={{ height: "64%" }} />
          </div>
        </div>
      )}
    </div>
  );
}
