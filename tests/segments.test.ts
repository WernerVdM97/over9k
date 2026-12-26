import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { nerd, plain } from "../lib/icons.ts";
import { Segments } from "../lib/segments.ts";
import { shortModel } from "../segments/model.ts";
import { draw, NOW, tempDir, text } from "./helpers.ts";

const right = (over: Parameters<typeof text>[0], list: string) => text(over, `left=\nright=${list}`, 120)[0]!.trim();

test("no emoji in either icon set", () => {
  for (const icon of [...Object.values(nerd), ...Object.values(plain)]) {
    // Digits, * and + have the Emoji property too, but only as text
    assert.doesNotMatch(icon, /\p{Extended_Pictographic}|\p{Emoji_Presentation}/u);
  }
});

test("git: the contract's order, and staged, edited and conflict each in their own colour", () => {
  const git = { branch: "main", behind: 1, ahead: 2, stashes: 3, conflicts: 4, staged: 5, modified: 6, untracked: 7 };
  for (const [icons, set] of [["nerd", nerd], ["plain", plain]] as const) {
    const conf = `left=git\nright=\nicons=${icons}`;
    assert.equal(
      text({ git }, conf)[0]!.trim(),
      `${set.branch} main ${set.behind} 1 ${set.ahead} 2 ${set.stash} 3 ${set.conflict} 4 ${set.staged} 5 ${set.modified} 6 ${set.untracked} 7`,
    );
    const row = draw({ git }, conf)[0]!;
    // Mocha's error, ok and warn
    for (const [icon, rgb] of [[set.conflict, "243;139;168"], [set.staged, "166;227;161"], [set.modified, "249;226;175"]]) {
      assert.ok(row.includes(`\x1b[38;2;${rgb}m${icon} `), `${icons}: ${icon} is not ${rgb}`);
    }
  }
  const own = draw({ git }, "left=git\nright=\ncolor_git_staged=#010203\ncolor_git_conflict=#040506\ncolor_git_modified=#070809")[0]!;
  for (const [icon, rgb] of [[nerd.staged, "1;2;3"], [nerd.conflict, "4;5;6"], [nerd.modified, "7;8;9"]]) {
    assert.ok(own.includes(`\x1b[38;2;${rgb}m${icon} `), `${icon} ignores its key`);
  }
});

test("cost and daily name the currency and stay away at zero", () => {
  assert.equal(right({}, "cost daily"), `0.42 USD  ${nerd.day} 3.10 USD`);
  assert.equal(right({ cost: 0.004, daily: undefined }, "cost daily"), "");
});

test("context and cache wait as skeletons for the first answer", () => {
  const fresh = { answered: false, cached: false, ctxPct: null, cacheHit: undefined, tokIn: 0, tokOut: 0 };
  assert.equal(right(fresh, "ctx cache tokens"), `${nerd.ctx} --% ${nerd.cache} --% ${nerd.sent} -- ${nerd.recv} --`);
  assert.equal(right({ cached: false }, "cache"), "");
});

test("the cache tail counts down, then goes cold", () => {
  assert.equal(right({ cacheExp: NOW + 240_000 }, "cache"), `${nerd.cache} 97% 4m`);
  assert.equal(right({ cacheExp: NOW - 1 }, "cache"), `${nerd.cache} 97% ${nerd.cold}`);
});

test("each vendor has its icon, through a router or direct", () => {
  const icon = (provider: string, model: string) => right({ provider, model }, "model").split(" ")[0];
  assert.equal(icon("openrouter", "anthropic/claude-opus-5.2"), nerd.anthropic);
  assert.equal(icon("anthropic", "claude-opus-5.2"), nerd.anthropic);
  assert.equal(icon("deepseek", "deepseek-chat"), nerd.deepseek);
  assert.equal(icon("openrouter", "moonshotai/kimi-k3.1-pro"), nerd.moonshot);
  assert.equal(icon("openrouter", "google/gemini-4-carbon"), nerd.google);
  assert.equal(icon("openrouter", "x-ai/grok-5"), nerd.xai);
  assert.equal(icon("openrouter", "openai/gpt-5.5"), nerd.openai);
  assert.equal(icon("openrouter", "tencent/hy4-flash"), nerd.model);
});

test("model names lose their vendor", () => {
  assert.equal(shortModel("deepseek/deepseek-v4.1-flash"), "DSV4.1-flash");
  assert.equal(shortModel("deepseek-v4-flash-0731"), "DSV4-flash");
  assert.equal(shortModel("deepseek-v4-flash-vision-exp"), "DSV4-vision");
  assert.equal(shortModel("deepseek-v4-pro"), "DSV4-pro");
  assert.equal(shortModel("anthropic/claude-opus-5.2"), "opus-5.2");
  assert.equal(shortModel("z-ai/glm-5.3"), "glm-5.3");
});

test("the LSP badge counts, and a failure wins", () => {
  const lens = (s: string) => right({ statuses: new Map([["pi-lens-lsp", s]]) }, "lens");
  assert.equal(lens("LSP Active: ts, bash"), `${nerd.lens} 2`);
  assert.equal(lens("LSP Active: ts LSP Failed: go"), `${nerd.lens} err`);
  assert.equal(lens("LSP Inactive"), nerd.lens);
});

test("unclaimed statuses show without emoji, three at most", () => {
  const statuses = new Map([["pi-lens-lsp", "LSP Active: ts"], ["a", "\u{1F525} one"], ["b", "\u2601\uFE0F"], ["c", "a much longer status"], ["d", "x"], ["e", "y"]]);
  assert.equal(right({ statuses }, "lens status"), `${nerd.lens} 1 a one c a much long\u2026 d x`);
  assert.match(right({ statuses }, "status"), /^pi-lens-lsp LSP Active/);
});

test("a user segment reads the environment, draws on both sides and claims a status", async () => {
  const user = tempDir();
  writeFileSync(join(user, "launcher.ts"), `
    export const claims = ["search"];
    export default (bar: any) => {
      bar.tile(60, "left", "yellow", "", bar.data.env.MY_PRESET);
      bar.tile(30, "right", "green", "", "found " + bar.status("search"));
    };`);
  const s = new Segments();
  await s.load([user]);
  const row = text({ env: { MY_PRESET: "chat" }, statuses: new Map([["search", "ready"]]) }, "left=launcher\nright=status", 100, s)[0]!;
  assert.match(row, /^ chat +found ready $/);
});

test("provider and user files add, replace and fail alone", async () => {
  const provider = tempDir(), user = tempDir();
  writeFileSync(join(provider, "my-host.ts"), 'export default (bar: { tile: Function }) => bar.tile(5, "left", "cyan", "", "provider");');
  writeFileSync(join(user, "my-host.ts"), 'export default (bar: { tile: Function }) => bar.tile(5, "left", "cyan", "", "user");');
  writeFileSync(join(user, "cost.js"), 'export default (bar) => bar.tile(80, "right", "red", "", "mine");');
  writeFileSync(join(user, "broken.ts"), "export default (");
  writeFileSync(join(user, "empty.ts"), "export const x = 1;");
  writeFileSync(join(user, "throws.mjs"), 'export default (bar) => { bar.tile(5, "left", "red", "", "half"); throw new Error("no"); };');
  writeFileSync(join(user, "notes.md"), "");
  mkdirSync(join(user, "dir.ts"));
  const s = new Segments();
  await s.load([provider, user, join(user, "missing")]);
  assert.deepEqual(s.extra, ["my_host", "cost", "throws"]);
  const [row] = text({}, "", 160, s);
  assert.match(row!, /user/);
  assert.doesNotMatch(row!, /provider|half|0\.42/);
  assert.match(row!, /mine/);
  assert.equal([...s.problems.keys()].map((k) => k.split("/").at(-1)).sort().join(), "broken.ts,dir.ts,empty.ts,throws");
  assert.doesNotMatch(text({}, "left=dir", 160, s)[0]!, /user/);
});
