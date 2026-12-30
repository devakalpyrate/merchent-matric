export type Row = {
  order_id: string;
  order_date: string;
  customer_id: string;
  product_title: string;
  product_category: string;
  quantity: string;
  line_total: string;
  sales_channel: string;
  returned: string;
  return_date: string;
  return_reason: string;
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

export type DailySalesPoint = {
  date: string;
  sales: number;
  orders: number;
};

export type ProductRank = {
  title: string;
  units: number;
  revenue: number;
};

export type ReturnDetail = {
  orderId: string;
  customerId: string;
  productTitle: string;
  reason: string;
  units: number;
  refund: number;
  returnDate: string;
};

export type ChannelBreakdown = {
  channel: string;
  sales: number;
  orders: number;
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

export function salesOverTime(
  rows: Row[],
  start: string,
  end: string,
  category?: string,
): DailySalesPoint[] {
  const byDay = new Map<string, { sales: number; orders: Set<string> }>();
  for (const r of pick(rows, "order_date", start, end, category)) {
    const entry = byDay.get(r.order_date) ?? {
      sales: 0,
      orders: new Set<string>(),
    };
    entry.sales += Number(r.line_total);
    entry.orders.add(r.order_id);
    byDay.set(r.order_date, entry);
  }
  return [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, v]) => ({
      date,
      sales: Math.round(v.sales * 100) / 100,
      orders: v.orders.size,
    }));
}

export function topProducts(
  rows: Row[],
  start: string,
  end: string,
  category?: string,
): ProductRank[] {
  const byProduct = new Map<string, { units: number; revenue: number }>();
  for (const r of pick(rows, "order_date", start, end, category)) {
    const title = r.product_title || "Unknown";
    const entry = byProduct.get(title) ?? { units: 0, revenue: 0 };
    entry.units += Number(r.quantity);
    entry.revenue += Number(r.line_total);
    byProduct.set(title, entry);
  }
  return [...byProduct.entries()]
    .map(([title, v]) => ({
      title,
      units: v.units,
      revenue: Math.round(v.revenue * 100) / 100,
    }))
    .sort((a, b) => b.revenue - a.revenue || b.units - a.units);
}

export function returnsBreakdown(
  rows: Row[],
  start: string,
  end: string,
  category?: string,
): ReturnDetail[] {
  return returns(rows, start, end, category)
    .map((r) => ({
      orderId: r.order_id,
      customerId: r.customer_id,
      productTitle: r.product_title || "Unknown",
      reason: r.return_reason || "Unspecified",
      units: Number(r.quantity),
      refund: Math.round(Number(r.refund_amount) * 100) / 100,
      returnDate: r.return_date,
    }))
    .sort((a, b) => b.returnDate.localeCompare(a.returnDate));
}

export function salesByChannel(
  rows: Row[],
  start: string,
  end: string,
  category?: string,
): ChannelBreakdown[] {
  const byChannel = new Map<string, { sales: number; orders: Set<string> }>();
  for (const r of pick(rows, "order_date", start, end, category)) {
    const channel = r.sales_channel || "Other";
    const entry = byChannel.get(channel) ?? {
      sales: 0,
      orders: new Set<string>(),
    };
    entry.sales += Number(r.line_total);
    entry.orders.add(r.order_id);
    byChannel.set(channel, entry);
  }
  return [...byChannel.entries()]
    .map(([channel, v]) => ({
      channel,
      sales: Math.round(v.sales * 100) / 100,
      orders: v.orders.size,
    }))
    .sort((a, b) => b.sales - a.sales);
}
