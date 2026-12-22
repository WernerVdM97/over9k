// Tokens and money, from the session in memory and from today's session logs.
import { open, readdir, stat } from "node:fs/promises";
import { join } from "node:path";

export interface Usage {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
  cost: { total: number };
}

/** The parts of a session entry read here, whatever its type (pi's docs/session-format.md). */
export interface Entry {
  type: string;
  id?: string;
  timestamp?: string;
  kind?: string;
  usage?: Usage;
  message?: { role?: string; timestamp?: number; usage?: Usage };
}

/** What an entry was billed: the same rules as pi's own footer. */
export function usageOf(e: Entry): Usage | undefined {
  if (e.type === "message") return e.message?.role === "assistant" || e.message?.role === "toolResult" ? e.message.usage : undefined;
  return e.type === "usage" || e.type === "compaction" || e.type === "branch_summary" ? e.usage : undefined;
}

export const prompt = (u: Usage) => u.input + u.cacheRead + u.cacheWrite;
const at = (e: Entry) => Date.parse(e.timestamp ?? "");
// A fork copies its parent's entries with id and time, so the pair says they are the same spend.
const keyOf = (e: Entry) => `${e.id} ${e.timestamp}`;

export interface Totals {
  tokIn: number;
  tokOut: number;
  cost: number;
  today: number;
  answered: boolean;
  cached: boolean;
  cacheHit: number | undefined;
  /** When the cached prefix was last written or read, epoch milliseconds. */
  cacheAt: number | undefined;
  /** message.timestamp of the last assistant message. */
  lastAnswer: number | undefined;
  keys: Set<string>;
}

export function sessionTotals(entries: Iterable<Entry>, since: number): Totals {
  const t: Totals = {
    tokIn: 0, tokOut: 0, cost: 0, today: 0, answered: false, cached: false,
    cacheHit: undefined, cacheAt: undefined, lastAnswer: undefined, keys: new Set(),
  };
  for (const e of entries) {
    const u = usageOf(e);
    if (!u) continue;
    t.tokIn += prompt(u);
    t.tokOut += u.output;
    t.cost += u.cost.total;
    if (at(e) >= since) t.today += u.cost.total;
    if (u.cacheRead || u.cacheWrite) t.cached = true;
    t.keys.add(keyOf(e));
    if (e.message?.role === "assistant") {
      t.answered = true;
      t.lastAnswer = e.message.timestamp;
      if (prompt(u) > 0) {
        t.cacheHit = u.cacheRead / prompt(u);
        t.cacheAt = at(e);
      }
    } else if (e.type === "usage" && e.kind === "cache_warm") {
      t.cacheAt = at(e);
    }
  }
  return t;
}

export function startOfDay(now: number, day: "local" | "utc"): number {
  const d = new Date(now);
  return day === "utc" ? d.setUTCHours(0, 0, 0, 0) : d.setHours(0, 0, 0, 0);
}

interface Seen {
  offset: number;
  rows: Map<string, { at: number; cost: number }>;
}

/** Spend in the session logs. Only what was appended since the last scan is read. */
export class SpendLog {
  private files = new Map<string, Seen>();

  /** Reads the logs under `roots` that changed since `since`. Never rejects. */
  async scan(roots: string[], since: number): Promise<void> {
    for (const root of new Set(roots)) {
      const found = await readdir(root, { recursive: true, withFileTypes: true }).catch(() => []);
      for (const f of found) {
        if (!f.isFile() || !f.name.endsWith(".jsonl")) continue;
        const file = join(f.parentPath, f.name);
        // One unreadable file must not hide the rest
        await this.read(file, since).catch(() => {});
      }
    }
  }

  private async read(file: string, since: number): Promise<void> {
    const info = await stat(file);
    if (info.mtimeMs < since) {
      this.files.delete(file);
      return;
    }
    let seen = this.files.get(file);
    if (!seen || info.size < seen.offset) this.files.set(file, (seen = { offset: 0, rows: new Map() }));
    if (info.size === seen.offset) return;
    const handle = await open(file);
    try {
      const { buffer, bytesRead } = await handle.read({
        buffer: Buffer.alloc(info.size - seen.offset),
        position: seen.offset,
      });
      // Up to the last whole line: pi may be halfway through writing the next
      const end = buffer.subarray(0, bytesRead).lastIndexOf(10) + 1;
      seen.offset += end;
      for (const line of buffer.toString("utf8", 0, end).split("\n")) {
        if (!line.includes('"cost"')) continue;
        const e = parse(line);
        const cost = e && usageOf(e)?.cost?.total;
        if (e && typeof cost === "number") seen.rows.set(keyOf(e), { at: at(e), cost });
      }
    } finally {
      await handle.close();
    }
  }

  /** The spend since `since` that is not among `own`, each entry counted once. */
  total(since: number, own: ReadonlySet<string>): number {
    const counted = new Set(own);
    let sum = 0;
    for (const { rows } of this.files.values()) {
      for (const [key, row] of rows) {
        if (row.at < since || counted.has(key)) continue;
        counted.add(key);
        sum += row.cost;
      }
    }
    return sum;
  }
}

function parse(line: string): Entry | undefined {
  try {
    return JSON.parse(line) as Entry;
  } catch {
    return undefined;
  }
}
