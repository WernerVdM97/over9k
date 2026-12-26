import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { shortenDir } from "../lib/dir.ts";
import { parseStatus, readGit } from "../lib/git.ts";
import { tempDir } from "./helpers.ts";

const shown = (cwd: string, home: string, anchors: string[] = []) =>
  shortenDir(cwd, home, anchors).map((p) => (p.kind === "short" ? `<${p.text}>` : p.text)).join("/");

test("folders shorten to a unique prefix, anchors and the last stay whole", () => {
  const home = tempDir();
  for (const d of ["work/clients/zephyr-works/mono/packages/ui", "work/clients/zephyr-labs", "work/personal", ".config/x/sub", ".cache"]) {
    mkdirSync(join(home, d), { recursive: true });
  }
  symlinkSync(join(home, "work/personal"), join(home, "work/client-link"));
  writeFileSync(join(home, "work/clients/zephyr-works/mono/package.json"), "");
  assert.equal(shown(home, home), "~");
  assert.equal(shown(join(home, "work/clients/zephyr-works/mono/packages/ui"), home, ["package.json"]), "~/<w>/clients/<zephyr-w>/mono/<p>/ui");
  assert.equal(shown(join(home, ".config/x/sub"), home), "~/<.co>/x/sub");
  assert.equal(shown("/", home), "/");
  assert.equal(shown("/nowhere/at/all", home), "/nowhere/at/all");
});

test("porcelain v2 is counted, conflicts included", () => {
  const g = parseStatus("# branch.oid 1\n# branch.head main\n# branch.ab +2 -3\n1 M. a\n1 .M b\n2 RD c\nu UU d\n1 .T g\n1 .A h\n? e\n! f");
  assert.deepEqual(g, { branch: "main", ahead: 2, behind: 3, conflicts: 1, staged: 2, modified: 4, untracked: 1, stashes: 0 });
});

test("git: none, no commit yet, detached, stash, bare", async () => {
  const dir = tempDir();
  const run = (...args: string[]) =>
    execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", "-C", dir, ...args], { stdio: "pipe" });
  assert.equal(await readGit(dir), null);
  assert.equal(await readGit(""), null);
  run("init", "-q", "-b", "trunk");
  assert.equal((await readGit(dir))?.branch, "trunk");
  writeFileSync(join(dir, "a"), "1");
  run("add", "a");
  run("commit", "-qm", "one");
  writeFileSync(join(dir, "a"), "2");
  run("stash", "-q");
  run("checkout", "-q", "--detach");
  const g = await readGit(dir);
  assert.match(g!.branch, /^[0-9a-f]{7,}$/);
  assert.equal(g!.stashes, 1);
  assert.equal((await readGit(join(dir, ".git")))?.branch, g!.branch);
});
