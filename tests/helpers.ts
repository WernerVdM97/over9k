import { mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after } from "node:test";
import { Bar, type Data } from "../lib/bar.ts";
import { parseConfig } from "../lib/config.ts";
import { parsePalette } from "../lib/palette.ts";
import { Segments } from "../lib/segments.ts";

export const NOW = 1_800_000_000_000;

export function tempDir(): string {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "over9k-test-")));
  after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

export function data(over: Partial<Data> = {}): Data {
  return {
    env: { HOME: "/home/ann" }, now: NOW, cwd: "/home/ann", sessionId: "s1", sessionName: "", git: null,
    provider: "openrouter", model: "acme/acme-1", effort: "", ctxPct: 48, answered: true, cached: true,
    cacheHit: 0.97, cacheExp: undefined, tokIn: 438_000, tokOut: 12_400, cost: 0.42, daily: 3.1,
    statuses: new Map(), ...over,
  };
}

export const strip = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, "");

export function draw(over: Partial<Data> = {}, conf = "", width = 160, segments = new Segments()): string[] {
  const config = parseConfig(conf);
  const bar = new Bar(config, parsePalette(""), data(over), width);
  segments.draw(bar, config);
  return bar.rows(width);
}

export const text = (...args: Parameters<typeof draw>) => draw(...args).map(strip);

/** One "char fg bg bold italic" per character, so two ways to write the same row compare equal. */
export function cells(row: string): string[] {
  const out: string[] = [];
  let fg = "", bg = "", bold = false, ital = false;
  for (const part of row.split(/(\x1b\[[0-9;]*m)/)) {
    const code = /^\x1b\[([0-9;]*)m$/.exec(part)?.[1];
    if (code === undefined) {
      // A space has no foreground to compare
      for (const ch of part) out.push(ch === " " ? `  ${bg}` : `${ch} ${fg} ${bg} ${bold} ${ital}`);
    } else if (code === "0") (fg = bg = ""), (bold = ital = false);
    else if (code === "1" || code === "22") bold = code === "1";
    else if (code === "3" || code === "23") ital = code === "3";
    else if (code.startsWith("38") || code === "39") fg = code;
    else if (code.startsWith("48") || code === "49") bg = code;
  }
  return out;
}
