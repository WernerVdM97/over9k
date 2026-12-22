import { truncateToWidth } from "@earendil-works/pi-tui";
import type { Bar } from "../lib/bar.ts";

const EMOJI = /[\p{Extended_Pictographic}\uFE0F\u200D]/gu;

// This footer replaces pi's, which is where other extensions' statuses would show. Three at most.
export default function status(bar: Bar): void {
  let shown = 0;
  for (const key of bar.data.statuses.keys()) {
    if (bar.claimed.has(key) || shown === 3) continue;
    const text = bar.status(key).replace(EMOJI, "").replace(/\s+/g, " ").trim();
    if (!text) continue;
    bar.tile(10, "right", "fg_faint", "", `${key} ${truncateToWidth(text, 12, "\u2026").replaceAll(bar.RST, "")}`);
    shown++;
  }
}
