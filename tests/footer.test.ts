// The extension with a stand-in for pi: which events change which numbers.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { type Component, visibleWidth } from "@earendil-works/pi-tui";
import { strip, tempDir } from "./helpers.ts";

const home = tempDir();
Object.assign(process.env, { HOME: home, PI_CODING_AGENT_DIR: join(home, "agent"), XDG_CONFIG_HOME: "", XDG_DATA_HOME: "", XDG_STATE_HOME: "", OVER9K_CONFIG: "", OVER9K_PALETTE: "" });
mkdirSync(join(home, ".config/over9k/segments"), { recursive: true });
writeFileSync(join(home, ".config/over9k/segments/mine.js"), 'export default (bar) => bar.tile(5, "left", "cyan", "", "MINE");');
const { default: over9k } = await import("../extensions/over9k.ts");

const usage = (cost: number) => ({ input: 100, output: 50, cacheRead: 900, cacheWrite: 0, totalTokens: 1050, cost: { total: cost } });
const said = (at: number, cost: number) => ({ role: "assistant", timestamp: at, usage: usage(cost) });
const entry = (id: string, at: number, cost: number) => ({ type: "message", id, timestamp: new Date(at).toISOString(), message: said(at, cost) });

function start(entries: unknown[] = []) {
  const handlers = new Map<string, Function>();
  const commands = new Map<string, { handler: Function }>();
  const state = { entries, footer: undefined as (Component & { dispose(): void }) | undefined, notes: [] as string[], stale: false };
  const pi = {
    on: (name: string, fn: Function) => handlers.set(name, fn),
    registerCommand: (name: string, command: { handler: Function }) => commands.set(name, command),
    getThinkingLevel: () => "high",
  };
  const ctx = {
    hasUI: true, cwd: home, model: { provider: "openrouter", id: "acme/acme-1", reasoning: true },
    getContextUsage: () => ({ tokens: 1, contextWindow: 2, percent: 41.6 }),
    get sessionManager() {
      if (state.stale) throw new Error("stale");
      return { getEntries: () => state.entries, getSessionId: () => "s", getSessionName: () => "named\x1b[31m", getSessionDir: () => join(home, "agent/sessions/--x--") };
    },
    ui: {
      notify: (text: string) => state.notes.push(text),
      setFooter: (make: Function | undefined) => {
        state.footer?.dispose();
        state.footer = make?.({ requestRender() {} }, {}, { onBranchChange: () => () => {}, getExtensionStatuses: () => new Map(), getGitBranch: () => null });
      },
    },
  };
  over9k(pi as never);
  const fire = (name: string, event: object = {}) => handlers.get(name)!(event, ctx);
  fire("session_start");
  open.push(() => state.footer?.dispose());
  return { state, fire, run: (args = "") => commands.get("over9k")!.handler(args, ctx), row: () => strip(state.footer!.render(200).join("\n")) };
}
const open: (() => void)[] = [];
afterEach(() => open.splice(0).forEach((close) => close()));

test("a new session waits with skeletons, then shows the user's segment", async () => {
  const s = start();
  assert.match(s.row(), /--%.*acme-1.*hi/);
  await sleep(50);
  assert.match(s.row(), /MINE/);
  assert.match(s.row(), /named \[31m/, "no escape from a session name reaches the terminal");
});

test("the numbers tick while streaming and never dip or double when pi saves the message", async () => {
  const now = Date.now();
  const s = start([entry("a", now - 1000, 1)]);
  assert.match(s.row(), /1\.00 USD/);
  assert.match(s.row(), /42%/);
  s.fire("message_update", { message: said(now, 0.25) });
  assert.match(s.row(), /1\.25 USD/);
  s.fire("message_end", { message: said(now, 0.5) });
  assert.match(s.row(), /1\.50 USD/);
  await sleep(5);
  assert.match(s.row(), /1\.50 USD/);
  s.state.entries = [...s.state.entries, entry("b", now, 0.5)];
  s.fire("turn_end");
  assert.match(s.row(), /1\.50 USD/);
});

test("an aborted answer that pi never saved leaves the total when the run settles", () => {
  const s = start([entry("a", Date.now(), 1)]);
  s.fire("message_update", { message: said(Date.now() + 5, 3) });
  s.fire("agent_settled");
  assert.match(s.row(), / 1\.00 USD/);
});

test("today is this session plus the logs, without this session's own log", async () => {
  const now = Date.now();
  const own = entry("own", now, 1);
  const dir = join(home, "agent/sessions/--x--");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "own.jsonl"), `${JSON.stringify(own)}\n`);
  writeFileSync(join(dir, "other.jsonl"), `${JSON.stringify(entry("other", now, 2))}\n${JSON.stringify(entry("old", now - 3 * 86_400_000, 40))}\n`);
  const s = start([own]);
  await sleep(100);
  assert.match(s.row(), / 1\.00 USD .* 3\.00 USD/);
});

test("a replaced session keeps the last row instead of throwing", () => {
  const s = start([entry("a", Date.now(), 1)]);
  const before = s.row();
  s.state.stale = true;
  assert.equal(s.row(), before);
  assert.ok(s.state.footer!.render(20).every((r) => visibleWidth(r) <= 20));
});

test("a palette the bar does not use is named by the doctor, never in the bar", async () => {
  const s = start();
  const before = s.state.footer!.render(200);
  const file = join(home, "p.env");
  const doctor = async (text: string) => {
    writeFileSync(file, text);
    process.env.OVER9K_PALETTE = file;
    const mine = start();
    await mine.run("doctor");
    const row = mine.state.footer!.render(200);
    process.env.OVER9K_PALETTE = "";
    return { row, note: mine.state.notes[0]! };
  };
  const foreign = await doctor("base=#1e1e2e\ntext=#cdd6f4\nred=#010203");
  assert.match(foreign.note, /^palette   built-in$/m);
  assert.match(foreign.note, /^skipped   .*p\.env: .*Catppuccin.*huemax/m);
  assert.deepEqual(foreign.row, before);
  const stray = await doctor("text=#010203\nnord8=#010203");
  assert.match(stray.note, /^palette   .*p\.env$/m);
  assert.match(stray.note, /^unknown   text nord8 in the palette$/m);
  assert.deepEqual(stray.row, before);
});

test("the command turns it off and on, and the doctor says what is read", async () => {
  const s = start();
  await sleep(50);
  await s.run("doctor");
  assert.match(s.state.notes[0]!, /config    none at .*over9k\.conf[\s\S]*palette   built-in[\s\S]*added     mine/);
  await s.run();
  assert.equal(s.state.footer, undefined);
  await s.run("doctor");
  assert.match(s.state.notes[1]!, /off/);
  await s.run();
  assert.match(s.row(), /acme-1/);
});
