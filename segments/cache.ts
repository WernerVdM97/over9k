import type { Bar } from "../lib/bar.ts";
import { hitRamp, left } from "../lib/format.ts";

// pi-cache-optimizer says the same thing in words
export const claims = ["pi-cache-stats"];

// How much of the last prompt came from cache, then the time the prefix has left, or a snowflake
// once it went cold. Only models that pi knows a cache lifetime for have that tail.
export default function cache(bar: Bar): void {
  const { answered, cached, cacheHit, cacheExp, now } = bar.data;
  if (!answered) return bar.skeleton(45, bar.icons.cache);
  if (!cached || cacheHit === undefined) return;
  const pct = Math.round(cacheHit * 100);
  let out = `${bar.BG}${bar.fg(hitRamp(pct))}${bar.BOLD} ${bar.icons.cache} ${pct}%${bar.NOBOLD}`;
  if (cacheExp !== undefined) {
    out += cacheExp > now ? `${bar.fg("fg_faint")} ${left(cacheExp - now)}` : `${bar.fg("fg")} ${bar.icons.cold}`;
  }
  bar.tileRaw(45, "right", `${out} ${bar.RST}`);
}
