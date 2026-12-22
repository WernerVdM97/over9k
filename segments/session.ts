import type { Bar } from "../lib/bar.ts";

// The session's name, when it has one.
export default function session(bar: Bar): void {
  const name = bar.data.sessionName;
  if (!name) return;
  bar.tile(65, "left", "fg_mute", "", `${bar.ITAL}${name}${bar.NOITAL}`);
  bar.shrinks(name);
}
