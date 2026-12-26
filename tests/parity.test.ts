// The same session through nocap and through over9k, compared cell by cell. Needs a nocap checkout:
//   NOCAP_HOME=<checkout> npm test
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import type { Data } from "../lib/bar.ts";
import { cells, draw, NOW, strip, tempDir } from "./helpers.ts";

const nocap = process.env.NOCAP_HOME;

test("over9k draws what nocap draws", { skip: !nocap && "NOCAP_HOME is not set" }, () => {
  const home = tempDir();
  const cwd = join(home, "code/clients/demo");
  mkdirSync(cwd, { recursive: true });
  mkdirSync(join(home, "code/clones"), { recursive: true });
  const git = (...args: string[]) => execFileSync("git", ["-c", "core.hooksPath=/dev/null", "-C", cwd, ...args], { stdio: "pipe" });
  git("init", "-q", "-b", "feature/a-long-branch-name-to-shorten");
  writeFileSync(join(cwd, "a"), "");
  writeFileSync(join(cwd, "b"), "");
  git("add", "a");
  const transcript = join(home, "t.jsonl");
  // nocap feeds swarmdeck in the background; this must not reach the real one
  const bin = join(home, "bin");
  mkdirSync(bin);
  writeFileSync(join(bin, "swd"), "#!/bin/sh\n", { mode: 0o755 });

  const cases: Partial<Data>[] = [
    { ctxPct: 12, cacheHit: 0.98, cacheExp: NOW + 240_000, tokIn: 438_000, tokOut: 12_400, effort: "high" },
    { ctxPct: 86, cacheHit: 0.87, cacheExp: NOW - 60_000, tokIn: 1_260_000, tokOut: 950, effort: "xhigh" },
    { ctxPct: 98, cacheHit: 0.31, cacheExp: NOW + 5_400_000, tokIn: 9960, tokOut: 999_600, effort: "max" },
    { ctxPct: 63, cacheHit: 0.94, cacheExp: NOW + 30_000, tokIn: 32_100, tokOut: 3140, effort: "low" },
  ];
  let compared = 0;
  for (const c of cases) {
    writeFileSync(transcript, JSON.stringify({ message: { id: "m", usage: { input_tokens: c.tokIn, output_tokens: c.tokOut } } }));
    const payload = JSON.stringify({
      cwd, model: { display_name: "acme-1" }, effort: { level: c.effort }, context_window: { used_percentage: c.ctxPct },
      prompt_cache: { caching_observed: true, warm: c.cacheExp! > NOW, hit_ratio: c.cacheHit, expires_at: Math.floor(c.cacheExp! / 1000) },
      transcript_path: transcript, session_id: "s",
    });
    for (const icons of ["nerd", "plain"]) {
      for (const wrap of ["stack", "shed"]) {
        const conf = `left=dir git\nright=ctx model cache tokens\nicons=${icons}\nwrap=${wrap}\n`;
        const file = join(home, "nocap.conf");
        writeFileSync(file, conf);
        for (const width of [150, 110, 90, 76, 70, 58, 44, 30]) {
          // nocap leaves four cells to Claude Code's own indent, over9k has the whole width
          const theirs = execFileSync(join(nocap!, "bin/nocap"), {
            input: payload, encoding: "utf8",
            env: { PATH: `${bin}:${process.env.PATH}`, HOME: home, TMPDIR: home, NOCAP_CONFIG: file, NOCAP_NOW: String(NOW / 1000), COLUMNS: String(width + 4), LC_ALL: "en_US.UTF-8" },
          }).trimEnd().split("\n");
          const ours = draw(
            { ...c, env: { HOME: home }, cwd, provider: "acme", model: "acme-1", git: { branch: "feature/a-long-branch-name-to-shorten", staged: 1, modified: 0, untracked: 1, conflicts: 0, ahead: 0, behind: 0, stashes: 0 } },
            `${conf}narrow_cols=76`, width,
          );
          const label = `${icons} ${wrap} ${width}`;
          assert.deepEqual(ours.map(strip), theirs.map(strip), label);
          assert.deepEqual(ours.map(cells), theirs.map(cells), label);
          compared++;
        }
      }
    }
  }
  assert.equal(compared, 128);
});
