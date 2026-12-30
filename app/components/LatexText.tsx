"use client";

import katex from "katex";
import "katex/dist/katex.min.css";

type MathSegment =
  | { kind: "text"; value: string }
  | { kind: "inline-math"; value: string }
  | { kind: "display-math"; value: string };

function parseMath(input: string): MathSegment[] {
  const pattern =
    /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?!\s|\d)(?:\\.|[^$\n])+?(?<!\s)\$)/g;
  const segments: MathSegment[] = [];
  let lastIndex = 0;

  for (const match of input.matchAll(pattern)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      segments.push({ kind: "text", value: input.slice(lastIndex, idx) });
    }
    const raw = match[0];
    if (
      (raw.startsWith("$$") && raw.endsWith("$$")) ||
      (raw.startsWith("\\[") && raw.endsWith("\\]"))
    ) {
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

function renderInline(text: string) {
  return parseMath(text).map((seg, idx) => {
    if (seg.kind === "inline-math") {
      const html = katex.renderToString(seg.value, {
        displayMode: false,
        throwOnError: false,
      });
      return <span key={idx} dangerouslySetInnerHTML={{ __html: html }} />;
    }
    if (seg.kind === "display-math") {
      const html = katex.renderToString(seg.value, {
        displayMode: true,
        throwOnError: false,
      });
      return (
        <div
          key={idx}
          className="katex-display-wrap"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    }
    const tokens = seg.value.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return (
      <span key={idx}>
        {tokens.map((tok, tIdx) => {
          if (tok.startsWith("**") && tok.endsWith("**") && tok.length > 4) {
            return <strong key={tIdx}>{tok.slice(2, -2)}</strong>;
          }
          if (tok.startsWith("`") && tok.endsWith("`") && tok.length > 2) {
            return (
              <code key={tIdx} className="chat-inline-code">
                {tok.slice(1, -1)}
              </code>
            );
          }
          return <span key={tIdx}>{tok}</span>;
        })}
      </span>
    );
  });
}

function splitRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  return /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?$/.test(line.trim());
}

export function LatexText({ content }: { content: string }) {
  const blocks: React.ReactNode[] = [];
  const mathProtected = content.replace(
    /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\])/g,
    (m) => `\n${m}\n`,
  );
  const lines = mathProtected.split("\n");
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (
      (trimmed.startsWith("$$") && trimmed.endsWith("$$") && trimmed.length > 4) ||
      (trimmed.startsWith("\\[") && trimmed.endsWith("\\]") && trimmed.length > 4)
    ) {
      const expr = trimmed.slice(2, -2).trim();
      const html = katex.renderToString(expr, {
        displayMode: true,
        throwOnError: false,
      });
      blocks.push(
        <div
          key={`math-${i}`}
          className="katex-display-wrap"
          dangerouslySetInnerHTML={{ __html: html }}
        />,
      );
      i += 1;
      continue;
    }

    if (trimmed.startsWith("$$") || trimmed.startsWith("\\[")) {
      const endDelim = trimmed.startsWith("$$") ? "$$" : "\\]";
      const collected = [trimmed.slice(2)];
      i += 1;
      while (i < lines.length && !lines[i].trim().endsWith(endDelim)) {
        collected.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) {
        collected.push(lines[i].trim().slice(0, -2));
        i += 1;
      }
      const html = katex.renderToString(collected.join("\n").trim(), {
        displayMode: true,
        throwOnError: false,
      });
      blocks.push(
        <div
          key={`mblock-${i}`}
          className="katex-display-wrap"
          dangerouslySetInnerHTML={{ __html: html }}
        />,
      );
      continue;
    }

    if (
      trimmed.includes("|") &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = splitRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes("|")) {
        rows.push(splitRow(lines[i]));
        i += 1;
      }
      blocks.push(
        <div key={`table-${i}`} className="chat-table-wrap">
          <table className="chat-table">
            <thead>
              <tr>
                {headers.map((h, hIdx) => (
                  <th key={hIdx}>{renderInline(h)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, rIdx) => (
                <tr key={rIdx}>
                  {headers.map((_, cIdx) => (
                    <td key={cIdx}>{renderInline(r[cIdx] ?? "")}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ul key={`list-${i}`} className="chat-list">
          {items.map((item, liIdx) => (
            <li key={liIdx}>{renderInline(item)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    if (/^#{1,4}\s+/.test(trimmed)) {
      blocks.push(
        <p key={`head-${i}`} className="chat-heading">
          {renderInline(trimmed.replace(/^#{1,4}\s+/, ""))}
        </p>,
      );
      i += 1;
      continue;
    }

    if (!trimmed) {
      i += 1;
      continue;
    }

    blocks.push(
      <p key={`p-${i}`} className="chat-paragraph">
        {renderInline(line)}
      </p>,
    );
    i += 1;
  }

  return <div className="chat-answer">{blocks}</div>;
}
