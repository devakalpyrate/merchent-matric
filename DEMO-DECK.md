# Merchant Analytics Demo Review — Slide-by-Slide Deck (`DEMO-DECK.md`)

**Event:** Merchant Analytics Demo Review (Tuesday 4 November 2025, 15:00 UTC)
**Time Budget:** **10 minutes total** — **6 minutes** for slides + live Vercel demo (`https://merchent-matric.vercel.app/`), **4 minutes** for Q&A.
**Audience:** Engineering, Design, SRE, and Merchant Success (plain terms, no code dumps).

---

## Slide 1 — Title & Black Friday Readiness (0:00 – 0:45)

- **Headline:** Merchant Metrics & AI Report Assistant — Ready for Black Friday Reorders
- **Live URLs (Public, No Sign-In):**
  - Dashboard: `https://merchent-matric.vercel.app/`
  - AI Chat: `https://merchent-matric.vercel.app/chat`
- **Problem:** Merchants facing closing Black Friday reorder windows can't wait for hand-made reports when they need answers on sales, repeat buyers, and jacket returns.
- **Speaker Notes:**
  - Introduce the two-tab app: a fixed-period **Dashboard** (`last week`, `this week`, `last month`, `this month`) and an **AI Chat** workspace that turns plain-English merchant questions into instant charts.

---

## Slide 2 — How a Typed Question Turns Into a Chart (0:45 – 1:45)

*Answers Tomasz Kowalczyk (Senior Software Engineer)*

```mermaid
flowchart LR
    Q["1. Merchant types question"] --> AI["2. AI picks 1 metric tool + exact dates"]
    AI --> CSV["3. Server runs exact math on orders.csv"]
    CSV --> CH["4. Chart streams in immediately"]
    CH --> SUM["5. AI streams plain-English summary"]
```

- **Plain-Terms Workflow:**
  1. The merchant types a question (e.g., *"Which jackets came back as returns last week?"*).
  2. The AI model translates vague time phrases (`"last week"`, `"recently"`) into exact `YYYY-MM-DD` dates and picks **one** verified metric tool—it never guesses numbers from memory.
  3. Our server computes the exact totals and chart data directly from the store's order history (`orders.csv`).
  4. The app streams the **chart first** (`tool_result`), then streams the written summary (`delta` tokens) below it.
  5. If the free AI tier hits its daily rate limit (`429`), a built-in deterministic fallback still computes the exact dates, chart, and summary so the merchant is never blocked.

---

## Slide 3 — Choosing the Right Chart Shape & Palette (1:45 – 2:35)

*Answers Hana Sato (Product Designer, Admin Experience)*

| Metric / Question | Chart Shape | Why This Shape Fits |
| --- | --- | --- |
| **Net sales over time** | **Line graph** | Connects daily `order_date` totals to show revenue spikes, dips, and momentum. |
| **Top products & jacket returns** | **Bar graph** | Ranks products side by side so apparel sellers spot best sellers or return risks immediately. |
| **Repeat vs. one-time buyers / Channel split** | **Solid Pie chart** | Shows part-to-whole share with right-side color notation for instant comparison. |
| **Single totals & repeat customer list** | **Metrics cards & Table** | Gives headline numbers (`$543.50`, `8.3%`) at a glance and exact rows for auditing. |

- **Interactive Controls:** Every rendered graph includes a live **Line | Bar | Pie** switcher, hover tooltips, and optional AI point callouts, plus persistent **Chat & chart history** and **Store memory** in browser storage.

---

## Slide 4 — Speed, Vague Questions & Safety Guardrails (2:35 – 3:30)

*Answers Jonas Lindqvist (SRE) & Sofia Navarro (Merchant Success Lead)*

- **Time to First Chart (SRE):**
  - On submit, a **per-answer loading skeleton** appears immediately inside that reply bubble with 3 live stages (`1. Parse dates` → `2. Run CSV tool` → `3. Stream chart & reply`), keeping previous charts visible.
  - The chart renders as soon as the `tool_result` event arrives—before the text finishes streaming—and a **Stop** button lets merchants cancel anytime.
  - **Live Acceptance Suite:** `19/20` questions (`AQ-01`–`AQ-20`) passed against `https://merchent-matric.vercel.app/` (passing the `18/20` threshold with `0` crashes).
- **Vague, Missing & Out-of-Scope Questions (Merchant Success):**
  - Vague/missing dates (`"recently"`, `"lately"`, `"rn"`) default to the last 30 days (`2025-09-30` to `2025-10-29`), and `"this season"` / `"since summer"` default to `2025-05-01` to `2025-10-29` so a chart always renders.
  - Empty slices return **`"No data"`** instead of `0`, and incomplete periods (`"this week"`, `"this month"`) are marked **Unfinished** and never compared against full periods.
  - Out-of-scope questions (`AQ-07` Meta ad spend, `AQ-20` remaining stock) return a clear explanation with **no crash** and **no invented chart**.

---

## Slide 5 — Live Vercel Demo Script (3:30 – 5:30)

*Live walkthrough on `https://merchent-matric.vercel.app/` (screen shared, no sign-in)*

1. **Show Dashboard (`/`):** Point out `last week` (`2025-10-20` to `2025-10-26`, Complete): `$543.50` Net sales, `4` Orders, `4` Returned units, `$792.15` Refunds, `0% (0 of 4)` Repeat rate. Switch to `this month` (`Unfinished`) to show `C-10642` in Repeat Customers and no misleading comparison.
2. **Switch to AI Chat (`/chat`) & Type Daniel Okafor's Question:**
   > `Which jackets came back as returns last week?`
   - **What appears:**
     - Badges: `get_returns_report`, `2025-10-20 to 2025-10-26`, `Outerwear`
     - **Bar chart:** `Alpine Down Parka` (**3** units), `Northridge Insulated Jacket` (**1** unit)
     - **Summary:** 4 outerwear units returned (`$792.15` refunded) with exact return reasons (`Defective`, `Too large`, `Too small`).
3. **Quick Follow-Up:** Toggle the chart between **Bar / Pie / Line** and point out the left-side **Chat & chart history** + **Store memory**.

---

## Slide 6 — What Ships Before Black Friday (5:30 – 6:00)

*Answers Priya Raman (Engineering Manager, Merchant Analytics)*

- **Ready Today:**
  - Public Vercel deployment (`https://merchent-matric.vercel.app/`) with `OPENROUTER_API_KEY` + deterministic `429` fallback.
  - Unit tests (`8/8` passing) + live acceptance script (`npm run test:acceptance`, `19/20` passing).
- **Remaining Before 28 November:**
  - Connect live Shopify Admin/Webhook sync (replacing static `data/orders.csv`) and move `today` from sample `2025-10-29` to live UTC date.
  - Pin a dedicated paid/higher-quota OpenRouter model to eliminate free-tier latency spikes (`74s` outliers) and keep weekly Monday–Sunday rules strict (`AQ-05`).

---

## Q&A Cheat Sheet (6:00 – 10:00)

- **Priya (Ready for Black Friday?):** Yes for CSV-backed historical analysis today; live Shopify sync + non-free model tier are the only items left before 28 Nov.
- **Tomasz (Question → Chart):** LLM selects 1 tool + exact `YYYY-MM-DD` dates → TypeScript runs deterministic math on `orders.csv` → SSE sends `tool_result` (chart) first, then streams text.
- **Hana (Why that chart?):** Line for time trends, Bar for ranked products/returns, Solid Pie with right-side legend for shares, Table/Cards for exact totals and customer lists.
- **Jonas (Time to first chart):** Typical live OpenRouter calls land in ~4–13s (deterministic fallback is sub-second), with a per-answer skeleton from millisecond zero.
- **Sofia (Vague `"recently"`?):** Maps `"recently"` / `"lately"` to `2025-09-30..2025-10-29`, returns `"No data"` instead of `0` when empty, and refuses out-of-scope metrics without inventing charts.

---

## Prompt to Rebuild This 6-Slide Deck (`.pptx`)

> Create a 6-slide PowerPoint (`.pptx`) deck for the Merchant Analytics Demo Review (6 minutes for slides + live Vercel demo, 4 minutes Q&A; mixed Engineering, Design, SRE, and Merchant Success audience — plain terms, no code dumps):
> - **Slide 1 — Title & Black Friday Readiness:** Introduce the Merchant Metrics Dashboard (`https://merchent-matric.vercel.app/`) and AI Chat (`https://merchent-matric.vercel.app/chat`), public with no sign-in, built so merchants can answer Black Friday reorder questions instantly.
> - **Slide 2 — How a Typed Question Turns Into a Chart:** Show the 5-step plain-terms flow: Question → AI picks 1 metric tool + exact `YYYY-MM-DD` dates → Server computes exact math from `data/orders.csv` → Chart streams in first (`tool_result`) → AI streams summary (with deterministic `429` fallback if rate-limited).
> - **Slide 3 — Chart Shapes & Interactive UI:** Explain why Line (sales over time), Bar (top products & jacket returns), Solid Pie with right-side legend (repeat share & channel split), and Metrics Cards/Tables (totals & customer lists) were chosen, plus the live Line/Bar/Pie switcher and saved Chat & chart history.
> - **Slide 4 — Speed, Vague Questions & Guardrails:** Show the per-answer loading skeleton (`1. Parse dates → 2. Run CSV tool → 3. Stream chart & reply`), live acceptance score (`19/20` passed, `0` crashes — pull latest from `npm run test:acceptance`), vague-date defaults (`"recently"` → last 30 days), `"No data"` instead of `0`, and out-of-scope refusals (`AQ-07`, `AQ-20`).
> - **Slide 5 — Live Vercel Demo:** Walk through `last week` (`2025-10-20` to `2025-10-26`) totals (pull latest from `lib/metrics.ts`, e.g., `$543.50` net sales, `4` orders, `4` returned units, `$792.15` refunds) and type *"Which jackets came back as returns last week?"* live on `/chat`.
> - **Slide 6 — What Ships Before Black Friday (28 Nov):** Summarize what is live today vs. remaining items (live Shopify order sync, live UTC `today`, and higher-quota OpenRouter model).
