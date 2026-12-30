export type Row = {
  order_id: string;
  order_date: string;
  customer_id: string;
  product_category: string;
  quantity: string;
  line_total: string;
  returned: string;
  return_date: string;
  refund_amount: string;
};

export type RepeatCustomer = {
  id: string;
  orders: number;
  spend: number;
};

export type RepeatCustomerResult = {
  percent: number;
  repeat: number;
  total: number;
  list: RepeatCustomer[];
};

function pick(
  rows: Row[],
  field: "order_date" | "return_date",
  start: string,
  end: string,
  category?: string,
): Row[] {
  return rows.filter(
    (r) =>
      r[field] >= start &&
      r[field] <= end &&
      (!category || r.product_category === category),
  );
}

function returns(
  rows: Row[],
  start: string,
  end: string,
  category?: string,
): Row[] {
  return pick(rows, "return_date", start, end, category).filter(
    (r) => r.returned.trim().toLowerCase() === "true",
  );
}

function sum(
  rows: Row[],
  field: "line_total" | "quantity" | "refund_amount",
): number | null {
  if (!rows.length) return null;
  return Math.round(rows.reduce((a, r) => a + Number(r[field]), 0) * 100) / 100;
}

export function netSales(
  rows: Row[],
  start: string,
  end: string,
  category?: string,
): number | null {
  return sum(pick(rows, "order_date", start, end, category), "line_total");
}

export function orderCount(
  rows: Row[],
  start: string,
  end: string,
  category?: string,
): number | null {
  const found = pick(rows, "order_date", start, end, category);
  return found.length ? new Set(found.map((r) => r.order_id)).size : null;
}

export function returnedUnits(
  rows: Row[],
  start: string,
  end: string,
  category?: string,
): number | null {
  return sum(returns(rows, start, end, category), "quantity");
}

export function refundAmount(
  rows: Row[],
  start: string,
  end: string,
  category?: string,
): number | null {
  return sum(returns(rows, start, end, category), "refund_amount");
}

export function repeatCustomerRate(
  rows: Row[],
  start: string,
  end: string,
  category?: string,
): RepeatCustomerResult | null {
  const customers = new Map<string, { orders: Set<string>; spend: number }>();

  for (const r of pick(rows, "order_date", start, end, category)) {
    const entry = customers.get(r.customer_id) ?? {
      orders: new Set<string>(),
      spend: 0,
    };
    entry.orders.add(r.order_id);
    entry.spend += Number(r.line_total);
    customers.set(r.customer_id, entry);
  }

  if (!customers.size) return null;

  const list: RepeatCustomer[] = [...customers]
    .filter(([, c]) => c.orders.size >= 2)
    .map(([id, c]) => ({
      id,
      orders: c.orders.size,
      spend: Math.round(c.spend * 100) / 100,
    }))
    .sort((a, b) => b.orders - a.orders || b.spend - a.spend);

  return {
    percent: Math.round((list.length / customers.size) * 1000) / 10,
    repeat: list.length,
    total: customers.size,
    list,
  };
}
