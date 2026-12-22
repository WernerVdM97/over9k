import { type Bar, RANK_FLOOR } from "../lib/bar.ts";
import type { Icons } from "../lib/icons.ts";

// Matched against provider/id, because a router carries the vendor in the id. OpenAI is last:
// "chat" is also in names such as deepseek-chat.
const VENDORS: [RegExp, keyof Icons, string][] = [
  [/anthropic|claude/, "anthropic", "orange"],
  [/deepseek/, "deepseek", "cyan"],
  [/moonshot|kimi/, "moonshot", "purple"],
  [/google|gemini/, "google", "blue"],
  [/\bx-?ai\b|grok/, "xai", "fg"],
  [/openai|gpt|chat/, "openai", "green"],
];

// Warmth ranks by burn. xhigh is pink because orange is the token chip's fill.
const EFFORT: Record<string, [string, string]> = {
  off: ["fg_faint", "off"],
  minimal: ["teal", "mi"],
  low: ["teal", "lo"],
  medium: ["green", "m"],
  high: ["yellow", "hi"],
  xhigh: ["pink", "xH"],
  max: ["rose", "Mx"],
};

/** The id without its vendor: DSV4.1-flash, opus-5.2, kimi-k3.1-pro. */
export function shortModel(id: string): string {
  const base = id.split("/").at(-1)!.replace(/^claude-/, "");
  const ds = /^deepseek-v([\d.]+)-(flash-vision|\w+)/.exec(base);
  return ds ? `DSV${ds[1]}-${ds[2]!.replace("flash-vision", "vision")}` : base;
}

export default function model(bar: Bar): void {
  const { provider, model: id, effort } = bar.data;
  if (!id) return;
  const source = `${provider}/${id}`.toLowerCase();
  const [, icon, colour] = VENDORS.find(([match]) => match.test(source)) ?? [null, "model" as const, "purple"];
  bar.tile(RANK_FLOOR, "right", colour, bar.icons[icon], shortModel(id), true);
  if (effort) {
    const [fill, label] = EFFORT[effort] ?? ["fg_faint", effort];
    bar.tileFill(RANK_FLOOR, "right", fill, label);
  }
}
