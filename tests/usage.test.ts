import assert from "node:assert/strict";
import { appendFileSync, mkdirSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { count, left } from "../lib/format.ts";
import { type Entry, sessionTotals, SpendLog, startOfDay } from "../lib/usage.ts";
import { tempDir } from "./helpers.ts";

const DAY = Date.UTC(2026, 11, 22);
const HOUR = 3_600_000;
const usage = (cost: number, input = 10, cacheRead = 90) => ({ input, output: 5, cacheRead, cacheWrite: 0, cost: { total: cost } });
const answer = (id: string, at: number, cost: number): Entry => ({
  type: "message", id, timestamp: new Date(at).toISOString(), message: { role: "assistant", timestamp: at, usage: usage(cost) },
});
const lines = (...entries: Entry[]) => entries.map((e) => `${JSON.stringify(e)}\n`).join("");

test("numbers print as nocap's", () => {
  assert.deepEqual([0, 950, 3140, 9960, 32_100, 999_499, 999_500, 12_400_000].map(count), ["0", "950", "3.1k", "10k", "32k", "999k", "1.0M", "12M"]);
  assert.deepEqual([-5, 59, 60, 5400, 7200, 86400 * 4].map((s) => left(s * 1000)), ["<1m", "<1m", "1m", "1.5h", "2h", "4d"]);
});

test("a session counts everything pi's own footer counts", () => {
  const t = sessionTotals(
    [
      answer("a", DAY - HOUR, 1),
      { type: "message", id: "u", timestamp: "", message: { role: "user" } },
      { type: "message", id: "t", timestamp: new Date(DAY).toISOString(), message: { role: "toolResult", usage: usage(0.1) } },
      { type: "compaction", id: "c", timestamp: new Date(DAY).toISOString(), usage: usage(0.2) },
      { type: "compaction", id: "d", timestamp: new Date(DAY).toISOString() },
      { type: "usage", kind: "cache_warm", id: "w", timestamp: new Date(DAY + HOUR).toISOString(), usage: usage(0.3) },
    ],
    DAY,
  );
  assert.equal(t.cost.toFixed(2), "1.60");
  assert.equal(t.today.toFixed(2), "0.60");
  assert.deepEqual([t.tokIn, t.tokOut, t.cacheHit, t.cacheAt, t.lastAnswer], [400, 20, 0.9, DAY + HOUR, DAY - HOUR]);
});

test("the day starts at midnight, here or in UTC", () => {
  assert.equal(startOfDay(DAY + 5 * HOUR, "utc"), DAY);
  const d = new Date(startOfDay(DAY + 5 * HOUR, "local"));
  assert.deepEqual([d.getHours(), d.getMinutes(), d.getMilliseconds()], [0, 0, 0]);
});

test("today's spend over every log: forks once, the own session not, only what was appended", async () => {
  const root = tempDir();
  mkdirSync(join(root, "--a--/nested"), { recursive: true });
  const [one, fork, nested, old] = ["--a--/1.jsonl", "2.jsonl", "--a--/nested/3.jsonl", "4.jsonl"].map((f) => join(root, f)) as [string, string, string, string];
  const shared = answer("a", DAY + HOUR, 1);
  writeFileSync(one, lines({ type: "session" }, answer("y", DAY - HOUR, 50), shared));
  writeFileSync(fork, lines(shared, answer("b", DAY + HOUR, 2)));
  writeFileSync(nested, `not json "cost"\n${lines(answer("c", DAY + HOUR, 4))}`);
  writeFileSync(old, lines(answer("z", DAY + HOUR, 100)));
  utimesSync(old, new Date(DAY - HOUR), new Date(DAY - HOUR));
  for (const f of [one, fork, nested]) utimesSync(f, new Date(DAY + HOUR), new Date(DAY + HOUR));

  const log = new SpendLog();
  const none = new Set<string>();
  await log.scan([root, root, join(root, "missing")], DAY);
  assert.equal(log.total(DAY, none), 7);
  assert.equal(log.total(DAY, sessionTotals([shared], DAY).keys), 6);

  // Half a line now, the rest later, with a character split over the two reads
  const next = Buffer.from(lines({ ...answer("d", DAY + HOUR, 8), kind: "\u65E5" }));
  const cut = next.indexOf(0xe6) + 1;
  appendFileSync(one, next.subarray(0, cut));
  await log.scan([root], DAY);
  assert.equal(log.total(DAY, none), 7);
  appendFileSync(one, next.subarray(cut));
  await log.scan([root], DAY);
  assert.equal(log.total(DAY, none), 15);

  // A file written anew is read from its start
  writeFileSync(one, lines(answer("e", DAY + HOUR, 16)));
  await log.scan([root], DAY);
  assert.equal(log.total(DAY, none), 23);
  assert.equal(log.total(DAY + 24 * HOUR, none), 0);
});
