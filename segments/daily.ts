import type { Bar } from "../lib/bar.ts";

// What today cost, over every session on this machine. Filled where the session's cost is plain,
// so the two amounts do not read as one.
export default function daily(bar: Bar): void {
  const usd = (bar.data.daily ?? 0).toFixed(2);
  if (usd !== "0.00") bar.tileFill(85, "right", "yellow", `${bar.icons.day} ${usd} USD`);
}
