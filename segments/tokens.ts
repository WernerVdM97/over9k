import type { Bar } from "../lib/bar.ts";
import { count } from "../lib/format.ts";

// Session traffic, cache reads included. Only one of the pair is filled, or they read as one.
export default function tokens(bar: Bar): void {
  const { tokIn, tokOut } = bar.data;
  const { sent, recv } = bar.icons;
  if (!tokIn && !tokOut) return bar.tile(70, "right", "fg_faint", sent, `-- ${recv} --`);
  bar.tile(70, "right", "orange", sent, count(tokIn));
  bar.tileFill(70, "right", "orange", `${recv} ${count(tokOut)}`);
}
