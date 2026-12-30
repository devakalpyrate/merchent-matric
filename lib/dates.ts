export type Period = "last week" | "this week" | "last month" | "this month";
export type Range = { start: string; end: string; unfinished: boolean };

const iso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d));

export function toRange(period: Period, today: string): Range {
  const t = new Date(`${today}T00:00:00Z`);
  const y = t.getUTCFullYear();
  const m = t.getUTCMonth();
  const d = t.getUTCDate();
  const monday = d - ((t.getUTCDay() + 6) % 7);

  if (period === "last week") {
    return {
      start: iso(utc(y, m, monday - 7)),
      end: iso(utc(y, m, monday - 1)),
      unfinished: false,
    };
  }
  if (period === "this week") {
    return {
      start: iso(utc(y, m, monday)),
      end: today,
      unfinished: true,
    };
  }
  if (period === "last month") {
    return {
      start: iso(utc(y, m - 1, 1)),
      end: iso(utc(y, m, 0)),
      unfinished: false,
    };
  }
  return {
    start: iso(utc(y, m, 1)),
    end: today,
    unfinished: true,
  };
}
