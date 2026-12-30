"use client";

import katex from "katex";
import "katex/dist/katex.min.css";

type Segment =
  | { kind: "text"; value: string }
  | { kind: "inline-math"; value: string }
  | { kind: "display-math"; value: string };

function parseSegments(input: string): Segment[] {
  const pattern = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?!\s)(?:\\.|[^$\n])+?(?<!\s)\$)/g;
  const segments: Segment[] = [];
  let lastIndex = 0;

  for (const match of input.matchAll(pattern)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      segments.push({ kind: "text", value: input.slice(lastIndex, idx) });
    }
    const raw = match[0];
    if (raw.startsWith("$$") && raw.endsWith("$$")) {
      segments.push({ kind: "display-math", value: raw.slice(2, -2).trim() });
    } else if (raw.startsWith("\\[") && raw.endsWith("\\]")) {
      segments.push({ kind: "display-math", value: raw.slice(2, -2).trim() });
    } else if (raw.startsWith("\\(") && raw.endsWith("\\)")) {
      segments.push({ kind: "inline-math", value: raw.slice(2, -2).trim() });
    } else {
      segments.push({ kind: "inline-math", value: raw.slice(1, -1).trim() });
    }
    lastIndex = idx + raw.length;
  }

  if (lastIndex < input.length) {
    segments.push({ kind: "text", value: input.slice(lastIndex) });
  }

  return segments;
}

function renderInlineMarkdown(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    return <span key={idx}>{part}</span>;
  });
}

export function LatexText({ content }: { content: string }) {
  const segments = parseSegments(content);

  return (
    <div className="chat-answer">
      {segments.map((seg, idx) => {
        if (seg.kind === "text") {
          return <span key={idx}>{renderInlineMarkdown(seg.value)}</span>;
        }
        const html = katex.renderToString(seg.value, {
          displayMode: seg.kind === "display-math",
          throwOnError: false,
        });
        if (seg.kind === "display-math") {
          return (
            <div
              key={idx}
              className="katex-display-wrap"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }
        return (
          <span
            key={idx}
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      })}
    </div>
  );
}
