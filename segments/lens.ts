import type { Bar } from "../lib/bar.ts";

export const claims = ["pi-lens-lsp"];

// pi-lens: how many language servers run. Red when one failed, which outranks the others running.
export default function lens(bar: Bar): void {
  const text = bar.status("pi-lens-lsp");
  if (!text) return;
  const running = /LSP Active:?(.*)/.exec(text)?.[1]?.split(",").filter((s) => s.trim()).length;
  const failed = /LSP Failed/.test(text);
  const label = [bar.plain ? "lsp" : bar.icons.lens, failed ? "err" : running || ""].filter(Boolean).join(" ");
  bar.tile(40, "right", failed ? "red" : running === undefined ? "fg_faint" : "green", "", label);
}
