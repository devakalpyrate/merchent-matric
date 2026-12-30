"use client";

import { useState } from "react";
import type { RepeatCustomer } from "../../lib/metrics";

type Props = {
  customers: RepeatCustomer[];
  hasData: boolean;
};

const formatCurrency = (value: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value);

export function RepeatCustomersDrawer({ customers, hasData }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <section className="panel animate-in" style={{ animationDelay: "340ms" }}>
      <button
        type="button"
        className="drawer-trigger"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="drawer-title">
          <span className="drawer-dot" />
          {open ? "Hide repeat customers" : "Show repeat customers"}
          <span className="drawer-count">{customers.length}</span>
        </span>
        <svg
          className={`chevron ${open ? "chevron-open" : ""}`}
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      <div className={`drawer-body ${open ? "drawer-body-open" : ""}`}>
        <div className="drawer-inner">
          {!hasData ? (
            <p className="empty">No data for this period.</p>
          ) : customers.length > 0 ? (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Customer ID</th>
                    <th>Orders</th>
                    <th>Total spend</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map((customer, index) => (
                    <tr
                      key={customer.id}
                      className="table-row"
                      style={{ animationDelay: `${index * 45}ms` }}
                    >
                      <td>
                        <span className="customer-badge">{customer.id}</span>
                      </td>
                      <td>{customer.orders}</td>
                      <td className="spend">{formatCurrency(customer.spend)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="empty">
              No repeat customers (2+ orders) in this period.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
