# Merchant Metrics & AI Report Assistant

**Live Preview (Public, No Sign-In Required):**
- Dashboard: https://merchent-matric.vercel.app/
- AI Chat: https://merchent-matric.vercel.app/chat

A Next.js and TypeScript analytics dashboard and streaming OpenRouter AI assistant for Shopify order history (`data/orders.csv`, May to October 2025).

---

## System Flowchart

```mermaid
flowchart TD
    U["Merchant Question in /chat"] --> UI["MerchantChat.tsx (localStorage + Store Memory)"]
    UI -->|"POST /api/chat (messages + memory)"| API["app/api/chat/route.ts"]
    API -->|"Validate key & message"| V1{"Valid?"}
    V1 -->|"No (400 / 500)"| ERR["Return JSON error to UI"]
    V1 -->|"Yes"| OR1["OpenRouter Call 1: Pick 1 tool + exact YYYY-MM-DD dates"]
    OR1 -->|"HTTP error"| ERR2["Return 502 error"]
    OR1 -->|"No tool call (e.g. out-of-scope)"| FALLBACK["Stream fallback text via SSE"]
    OR1 -->|"Tool call"| PARSE["Parse tool args (try/catch fallback if invalid JSON)"]
    PARSE --> TOOL["executeMetricTool() -> lib/metrics.ts on data/orders.csv"]
    TOOL -->|"Emit SSE status: querying"| SSE1["Stream tool_result (exact dates + chart data)"]
    SSE1 -->|"Emit SSE status: streaming"| OR2["OpenRouter Call 2 (stream: true) with tool summary"]
    OR2 -->|"Stream delta tokens"| RENDER["Render PlainXYGraph (Line/Bar/Pie) + LatexText (KaTeX & Tables)"]
    RENDER --> SAVE["Persist conversation & chart in localStorage"]
```

---

## How the LLM & System Flow Work

1. **Client & Memory (`app/components/MerchantChat.tsx`)**
   - Conversations (`merchant-metrics-sessions-v1`) and persistent **Store memory** notes (`merchant-metrics-memory-v1`) are stored in browser `localStorage`.
   - When the merchant submits a question, the client sends the active conversation's `messages` history and `memory` notes to `POST /api/chat`, and immediately renders `ChartLoadingState` (a per-answer animated skeleton) inside that reply bubble.
2. **Step 1 — Date Resolution & Tool Selection (`app/api/chat/route.ts`)**
   - The server injects `BASE_SYSTEM_PROMPT` (`today = 2025-10-29`, Monday–Sunday weeks, available categories: `Outerwear`, `Tops`, `Bottoms`, `Knitwear`, `Accessories`) plus any saved merchant memory notes.
   - OpenRouter (`OPENROUTER_MODEL`, defaulting to `openrouter/free`) is called with `parallel_tool_calls: false` and the six merchant-worded tools from `lib/tools.ts`.
3. **Step 2 — Deterministic CSV Execution (`lib/tools.ts` & `lib/metrics.ts`)**
   - The LLM never performs mental math on raw CSV rows. TypeScript executes the selected metric function (`netSales`, `orderCount`, `returnedUnits`, `refundAmount`, `repeatCustomerRate`, `salesOverTime`, `topProducts`, `returnsBreakdown`, `salesByChannel`) directly over `data/orders.csv`.
   - `executeMetricTool` produces both `summary` (for the LLM) and `chart` (`kind`: `line` | `bar` | `pie`, `xLabel`, `yLabel`, `points`, and optional `highlightLabel` / `highlightNote`).
4. **Step 3 — SSE Streaming & Visualization**
   - The route streams Server-Sent Events (`text/event-stream`):
     - `{"type":"status","stage":"querying"}`
     - `{"type":"tool_result","payload":...}` (immediately replaces the loading skeleton with `PlainXYGraph` and exact date/tool badges)
     - `{"type":"status","stage":"streaming"}`
     - `{"type":"delta","text":"..."}` (tokens streamed live into `LatexText`, which renders KaTeX equations, Markdown tables, lists, and bold text)
     - `{"type":"done"}`

---

## Detecting LLM Errors & Unwanted Outputs

| Failure / Unwanted Behavior | How the System Detects & Handles It |
| --- | --- |
| **Missing API key or empty prompt** | `POST /api/chat` checks `OPENROUTER_API_KEY` (`500`) and `history.length` (`400`) before calling OpenRouter. |
| **Upstream OpenRouter failure / 404 / rate limit** | Non-OK responses from OpenRouter return a structured `502` JSON error displayed cleanly in the chat UI. |
| **Malformed tool arguments JSON from LLM** | `JSON.parse(toolCall.function.arguments)` is wrapped in `try/catch`, falling back to a safe default range (`2025-10-20` to `2025-10-26`) so execution never crashes. |
| **LLM hallucinating numbers or inventing `0`** | All calculations run deterministically in `lib/metrics.ts`; empty ranges return `null` (`"No data"`), and the system prompt instructs the model to report `"No data"` instead of `0`. |
| **Out-of-scope questions (e.g., ROAS / ad spend)** | If no tool matches (`!toolCall`), the route streams the model's explanation that only order, product, channel, customer, and return columns exist in `orders.csv`. |
| **Currency `$` colliding with KaTeX math** | `LatexText.tsx` uses `/\$(?!\s\|\d)...\$/` so currency values like `$657` or `$294.15` are never misparsed as LaTeX math delimiters. |
| **Raw Markdown pipe tables** | `LatexText.tsx` detects `\| ... \|` header + separator rows and converts them into styled HTML `<table>` elements. |
| **Long / stuck streams** | An `AbortController` **Stop** button lets the merchant cancel an in-flight SSE stream at any time. |
| **Browser extension hydration mismatch** | `app/layout.tsx` sets `suppressHydrationWarning` on `<html>` to ignore extension-injected attributes. |

---

## How to Correct & Tune the System

- **Fix date rules or period boundaries**: Edit `toRange` in `lib/dates.ts` (e.g., update `today` in `app/page.tsx` and `BASE_SYSTEM_PROMPT` in `app/api/chat/route.ts`).
- **Adjust metric calculations**: Edit `lib/metrics.ts` and add corresponding unit tests in `tests/metrics.test.ts`.
- **Improve tool selection accuracy**: Refine the `"Use this when a merchant asks ..."` descriptions in `lib/tools.ts` using real phrasing from merchant requests.
- **Guide responses without code edits**: Add persistent preferences in the **Store memory** sidebar on `/chat`.

---

## Design Decisions & Q&A

- **Why these five metrics (`netSales`, `orderCount`, `returnedUnits`, `refundAmount`, `repeatCustomerRate`)?**
  Together they show complete store health: top-line demand (`netSales`, unique `orderCount`), revenue leaking back out by `return_date` (`returnedUnits`, `refundAmount`), and customer retention (`repeatCustomerRate`, since retaining buyers costs far less than acquiring new ones).
- **Why mark `"this week"` and `"this month"` as `unfinished` and return `"No data"` instead of `0`?**
  Incomplete periods are flagged `unfinished` and never compared against full periods so merchants aren't misled by partial-week drops. Returning `null` (`"No data"`) prevents empty date ranges or inactive categories from looking like zero sales or zero returns.
- **Why keep `OPENROUTER_API_KEY` server-side and emit `tool_result` before `delta` tokens?**
  Server-side execution protects the API key and raw CSV, deterministic TypeScript tools prevent LLM math errors, and emitting `tool_result` first renders the chart immediately while the text streams in.
- **Why place the loading skeleton inside each reply bubble?**
  Scoping `ChartLoadingState` per answer gives instant feedback during OpenRouter tool selection, keeps all previous charts visible for comparison, and prevents layout shift when the chart swaps in.

---

## Validation & Verification

1. **TypeScript check**:
   ```bash
   npx tsc --noEmit
   ```
2. **Unit tests (Vitest)**:
   ```bash
   npm test
   ```
   Covers `toRange` date rules (Monday–Sunday weeks, calendar months, year boundaries, `unfinished` flags), `"No data"` (`null`) empty-range behavior, multi-line `orderCount`, `return_date` filtering, `repeatCustomerRate`, graphical helpers, and `executeMetricTool`.
3. **Production build check**:
   ```bash
   npm run build
   ```
   Verifies static/dynamic routes (`/`, `/chat`, `/api/chat`) and `next.config.ts` file tracing.
4. **Live acceptance suite (`AQ-01`–`AQ-20`)**:
   ```bash
   npm run test:acceptance
   ```
   Loops over all 20 acceptance questions against `https://merchent-matric.vercel.app/api/chat` (or `ACCEPTANCE_URL`) and prints `[PASS]` / `[FAIL]` per question with tool, date range, and latency.

---

## Setup and Run Locally

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure `.env` (git-ignored):
   ```env
   OPENROUTER_API_KEY=your_openrouter_api_key
   OPENROUTER_MODEL=openrouter/free
   ```
3. Run tests and start the server:
   ```bash
   npm test
   npm run dev
   ```
4. Open `http://localhost:3000` (Dashboard) or `http://localhost:3000/chat` (AI Chat).

---

## Metric Tools & Chart Shapes

- `get_net_sales` → **Line**: daily `order_date` revenue movement, spikes, and dips.
- `get_order_count` → **Bar**: discrete daily order counts.
- `get_returns_report` → **Bar**: returned units and refunds by product (`return_date`).
- `get_top_products` → **Bar**: best sellers ranked by revenue or units sold.
- `get_repeat_customers` → **Solid Pie + Table**: repeat (`2+` orders) vs. one-time buyer share with right-side color notation.
- `get_sales_by_channel` → **Solid Pie**: revenue share across `Online Store`, `Shop app`, `Point of Sale`, and `Instagram`.

---

## Deploy on Vercel

1. Push the repository to GitHub (`https://github.com/devakalpyrate/merchent-matric`).
2. Import the repository in the Vercel dashboard (Framework Preset: **Next.js**).
3. Add Environment Variables in Vercel Project Settings:
   - `OPENROUTER_API_KEY`: your OpenRouter API key
   - `OPENROUTER_MODEL`: `openrouter/free`
4. Disable **Deployment Protection** in Vercel Project Settings → Deployment Protection so merchants can open the dashboard without signing in.
5. Deploy. `next.config.ts` includes `./data/**/*` via `outputFileTracingIncludes` so `data/orders.csv` is bundled for `/` and `/api/chat`, and `app/api/chat/route.ts` sets `runtime = "nodejs"` and `dynamic = "force-dynamic"`.

### Vercel Preview Deployment Prompt

> Deploy the `merchent-matric` Next.js project to a public Vercel preview URL (with Deployment Protection disabled so anyone can open it without signing in), using `OPENROUTER_API_KEY` and `OPENROUTER_MODEL=openrouter/free` from `.env`, then test winter jacket returns (`AQ-03`) and five questions from the acceptance sheet against the live preview and return the preview URL.

---

## Acceptance Questions Alignment (`AQ-01`–`AQ-20`)

- **Channel & Category Filtering**: `lib/tools.ts` supports both `category` (`Outerwear`, `Knitwear`, `Accessories`, `Tops`, `Bottoms`) and `channel` (`Online Store`, `Shop app`, `Point of Sale`, `Instagram`).
- **Vague & Missing Dates**: `app/api/chat/route.ts` defaults vague/missing dates (`"lately"`, `"recently"`, `"rn"`) to `2025-09-30`–`2025-10-29` and `"this season"` / `"since summer"` to `2025-05-01`–`2025-10-29` so a chart always renders.
- **Out-of-Scope Guardrails**: Questions about Meta ad spend (`AQ-07`) or remaining stock levels (`AQ-20`) do not call tools or invent charts, returning a clear no-data explanation instead.

### Live Acceptance Test Results (`https://merchent-matric.vercel.app/chat`)

| ID | Question | Tool & Dates Used | What Came Back | Correct (Y/N) |
| --- | --- | --- | --- | --- |
| **AQ-03** | `which jackets came back the most last week` | `get_returns_report` (`2025-10-20` to `2025-10-26`, `Outerwear`) | **Bar chart** (`Alpine Down Parka`: 3, `Northridge Insulated Jacket`: 1) + `$792.15` refunded | **Y** |
| **AQ-01** | `sales last 30 days online store only` | `get_net_sales` (`2025-09-30` to `2025-10-29`, `Online Store`) | **Line chart** of daily net sales totaling `$1,413.10` | **Y** |
| **AQ-07** | `what's my ad spend on Meta this month` | None (Out of scope) | Clear no-data reply stating ad spend is not in order history; no crash or invented chart | **Y** |
| **AQ-10** | `how many ppl bought twice in october` | `get_repeat_customers` (`2025-10-01` to `2025-10-31`) | **Pie chart** showing `1` of `12` (`8.3%`), identifying `C-10642` (2 orders, `$294.15`) | **Y** |
| **AQ-17** | `whats my pos vs online split` | `get_sales_by_channel` (`2025-05-01` to `2025-10-29`) | **Pie chart** across Online Store (`$1,882.20`, 60.7%), Shop app (`16.2%`), POS (`13.2%`), Instagram (`9.9%`) | **Y** |
| **AQ-20** | `how many fleece vests do i have left in stock` | None (Out of scope) | Clear no-data reply stating real-time inventory stock is not tracked; no crash or invented chart | **Y** |
