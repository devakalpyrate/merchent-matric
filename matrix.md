# Merchant Metrics Matrix (`matrix.md`)

Reference specification for the Shopify Store Order History (`data/orders.csv`, May to October 2025) metrics, date rules, and graphical views.

## 1. Core Metrics

Every metric function takes `(rows, start, end, category?)` where `start` and `end` are inclusive `YYYY-MM-DD` dates and `category` is an optional `product_category` filter. When no rows match, functions return `null` and the UI displays `"No data"` instead of `0`.

| Metric | Business Question | Calculation | Date Column |
| --- | --- | --- | --- |
| **Net Sales** (`netSales`) | How much revenue did the store generate? | Sum of `line_total` | `order_date` |
| **Order Count** (`orderCount`) | How many orders were placed? | Count of unique `order_id` | `order_date` |
| **Returned Units** (`returnedUnits`) | How many items were returned? | Sum of `quantity` where `returned = true` | `return_date` |
| **Refund Amount** (`refundAmount`) | How much money was refunded? | Sum of `refund_amount` where `returned = true` | `return_date` |
| **Repeat Customer Rate** (`repeatCustomerRate`) | How many customers came back to buy again? | Customers with `>= 2` unique `order_id`s divided by all ordering customers (`%`, counts, and customer list with `orders` & `spend`) | `order_date` |

## 2. Analytical & Graphical Metrics

| View | Axes / Grouping | Purpose |
| --- | --- | --- |
| **Sales Over Time** (`salesOverTime`) | X: `order_date`, Y: `line_total` | Shows daily revenue and order volume trends across the selected period |
| **Top Products** (`topProducts`) | `product_title` ranked by `line_total` (revenue) or `quantity` (units) | Answers "what are my best sellers?" — defaults to revenue (with a toggle for units sold) because high-ticket items drive cash flow while unit count highlights inventory velocity |
| **Sales by Channel** (`salesByChannel`) | `sales_channel` (`Online Store`, `Shop app`, `Point of Sale`, `Instagram`) | Shows where revenue and orders originate |
| **Returns & Reasons** (`returnsBreakdown`) | `return_date`, `customer_id`, `product_title`, `return_reason`, `refund_amount` | Shows who returned products, which products were returned, and why |

## 3. Date Rules (`toRange`)

- **Weeks run Monday to Sunday.**
- **Sample `today`**: `2025-10-29` (Wednesday).
- **`"last week"`**: Previous complete Monday–Sunday (`2025-10-20` to `2025-10-26`, `unfinished: false`).
- **`"this week"`**: Current Monday through `today` (`2025-10-27` to `2025-10-29`, `unfinished: true`).
- **`"last month"`**: Previous complete calendar month (`2025-09-01` to `2025-09-30`, `unfinished: false`).
- **`"this month"`**: First day of current month through `today` (`2025-10-01` to `2025-10-29`, `unfinished: true`).
- **Period Comparison**: Repeat customer rate is compared against the previous complete period only when `unfinished` is `false`. Unfinished periods are never compared.

## 4. Sample Report Values (`today = 2025-10-29`)

### Last Week (`2025-10-20` to `2025-10-26`, Complete)
- **Net sales**: `$543.50`
- **Order count**: `4`
- **Returned units**: `4`
- **Refund amount**: `$792.15`
- **Repeat customer rate**: `0% (0 of 4)` (`0.0 pts` vs `2025-10-13` to `2025-10-19`)

### This Month (`2025-10-01` to `2025-10-29`, Unfinished)
- **Net sales**: `$2,261.25`
- **Order count**: `13`
- **Returned units**: `6`
- **Refund amount**: `$994.94`
- **Repeat customer rate**: `8.3% (1 of 12)` (`C-10642`: 2 orders, `$294.15` spend)
