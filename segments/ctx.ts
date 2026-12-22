import { type Bar, RANK_FLOOR } from "../lib/bar.ts";
import { ctxRamp } from "../lib/format.ts";

// Context fill. Unknown before the first response and right after a compaction.
export default function ctx(bar: Bar): void {
  if (bar.data.ctxPct === null) return bar.skeleton(RANK_FLOOR, bar.icons.ctx);
  const pct = Math.round(Math.min(bar.data.ctxPct, 999));
  bar.tile(RANK_FLOOR, "right", ctxRamp(pct), bar.icons.ctx, `${pct}%`);
}
