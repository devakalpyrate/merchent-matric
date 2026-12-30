# Merchant Metrics

A Next.js and TypeScript analytics dashboard and streaming OpenRouter assistant for Shopify order history (May to October 2025).

## Setup and Run

1. Install dependencies:

   ```bash
   npm install
   ```

2. Configure OpenRouter in `.env.local` for the `/api/chat` streaming route:

   ```bash
   OPENROUTER_API_KEY=your_openrouter_api_key
   OPENROUTER_MODEL=openrouter/free
   ```

3. Run the test suite:

   ```bash
   npm test
   ```

4. Start the development server:

   ```bash
   npm run dev
   ```

5. Open http://localhost:3000 in your browser.

The sample `today` date is set to `2025-10-29` in `app/page.tsx` and `app/api/chat/route.ts`.

## Streaming Chat Route (`POST /api/chat`)

`POST /api/chat` accepts `{ "message": "..." }`, uses the configured free OpenRouter model to translate vague merchant date phrases (relative to `2025-10-29`, Monday–Sunday weeks) into exact `YYYY-MM-DD` `start` and `end` dates, executes a single metric tool call against `data/orders.csv`, and streams Server-Sent Events (`tool_result` with chart data, `delta` tokens, and `done`).

## Metric Tools

- `get_net_sales`: Answers how much revenue the store brought in over an exact date range, with a daily sales chart.
- `get_order_count`: Counts how many unique orders customers placed in an exact date range, with daily order volume.
- `get_returns_report`: Shows returned units, refund dollars, and which customers/products came back with return reasons (filtered by `return_date`).
- `get_repeat_customers`: Shows what share of customers came back to order 2 or more times in the date range, with counts and total spend.
- `get_top_products`: Ranks best sellers by revenue or units sold for an exact date range.
- `get_sales_by_channel`: Breaks down revenue and orders across Online Store, Shop app, Point of Sale, and Instagram.

## Chart Shapes by Metric

- **Net sales over time** → **Line**: shows daily revenue movement, spikes, and dips across dates.
- **Top products & returned units by product** → **Bar**: compares ranked products side by side to spot best sellers or most-returned items.
- **Order count, returned units, refund amount, and repeat customer rate (totals)** → **Metrics card**: gives single summary numbers and period-over-period change immediately.
- **Repeat customer list & detailed return records** → **Table**: displays exact rows (`Customer ID`, `Orders`, `Total spend`, or return reason and date) for auditing.

## Deploy on Vercel

1. Push the repository to GitHub (`https://github.com/devakalpyrate/merchent-matric`).
2. Import the repository in the Vercel dashboard (Framework Preset: **Next.js**).
3. Add the following Environment Variables in Vercel Project Settings:
   - `OPENROUTER_API_KEY`: your OpenRouter API key
   - `OPENROUTER_MODEL`: `openrouter/free`
4. Deploy. `next.config.ts` includes `./data/**/*` via `outputFileTracingIncludes` so `data/orders.csv` is bundled for `/` and `/api/chat`.
