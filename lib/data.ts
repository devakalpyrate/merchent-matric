import { readFileSync } from "node:fs";
import { join } from "node:path";
import Papa from "papaparse";
import type { Row } from "./metrics";

export function loadRows(): Row[] {
  const raw = readFileSync(join(process.cwd(), "data/orders.csv"), "utf8");
  return Papa.parse<Row>(raw, {
    header: true,
    skipEmptyLines: true,
  }).data;
}
