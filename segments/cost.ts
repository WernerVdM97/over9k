import type { Bar } from "../lib/bar.ts";

// What this session cost, at pi's list prices: an estimate, not the invoice.
export default function cost(bar: Bar): void {
  const usd = bar.data.cost.toFixed(2);
  if (usd !== "0.00") bar.tile(80, "right", "yellow", "", `${usd} USD`, true);
}
