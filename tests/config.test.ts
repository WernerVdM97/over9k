import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { configFile, dataDir, paletteFile, parseConfig } from "../lib/config.ts";
import { parsePalette } from "../lib/palette.ts";
import { Settings } from "../lib/settings.ts";
import { tempDir } from "./helpers.ts";

test("values are taken, the last duplicate wins, keys ignore case", () => {
  const c = parseConfig("\uFEFFLEFT=dir, git\r\nright = ctx\nright=model\nwrap=shed\nnarrow_cols=70\nicons=plain\nday=utc\ncolor_git_clean=#AFD7AF\ncolor_bar=bg");
  assert.deepEqual([c.left, c.right, c.listsSet], [["dir", "git"], ["model"], true]);
  assert.deepEqual([c.wrap, c.narrowCols, c.icons, c.day], ["shed", 70, "plain", "utc"]);
  assert.deepEqual([c.colours.git_clean, c.colours.bar], ["#AFD7AF", "bg"]);
});

test("bad values keep the default, unknown keys are reported, comments are not", () => {
  const c = parseConfig("# wrap=shed\nwrap=sideways\nnarrow_cols=wide\ncolor_bar=mauve\nanchor_files=a;b\ntranscript=on\nnot a pair");
  const d = parseConfig("");
  assert.deepEqual({ ...c, unknown: [] }, d);
  assert.deepEqual(c.unknown, ["transcript"]);
  assert.equal(d.listsSet, false);
});

test("a relative XDG path is ignored", () => {
  assert.equal(configFile({ HOME: "/h", XDG_CONFIG_HOME: "rel" }), "/h/.config/over9k/over9k.conf");
  assert.equal(dataDir({ HOME: "/h", XDG_DATA_HOME: "/d" }), "/d/over9k");
});

test("the palette: environment, config, huemax, built-in", () => {
  const home = tempDir();
  const env = { HOME: home };
  const none = parseConfig("");
  assert.equal(paletteFile(env, none), "");
  const current = join(home, ".local/state/huemax/current");
  mkdirSync(current, { recursive: true });
  writeFileSync(join(current, "palette.env"), "");
  assert.equal(paletteFile(env, none), join(current, "palette.env"));
  assert.equal(paletteFile(env, parseConfig("palette=~/p.env")), join(home, "p.env"));
  assert.equal(paletteFile({ ...env, OVER9K_PALETTE: "/x" }, parseConfig("palette=~/p.env")), "/x");
});

test("palette names: ours, Catppuccin's, and which sky is meant", () => {
  assert.equal(parsePalette("").get("purple"), "#cba6f7");
  assert.equal(parsePalette("").get("mauve"), undefined);
  assert.equal(parsePalette('purple = "#010203" # note').get("purple"), "#010203");
  assert.equal(parsePalette("mauve=#010203").get("purple"), "#010203");
  assert.equal(parsePalette("sky=#010203").get("sky"), "#010203");
  assert.equal(parsePalette("sky=#010203\nmauve=#040506").get("cyan"), "#010203");
  assert.equal(parsePalette("bar=#010203").get("bg_sunk"), "#010203");
  assert.equal(parsePalette("red=nope").get("red"), "#f38ba8");
});

test("a changed config or theme is read again, at most once a second", () => {
  const home = tempDir();
  const state = join(home, ".local/state/huemax/current");
  mkdirSync(state, { recursive: true });
  const env = { HOME: home, OVER9K_CONFIG: join(home, "c.conf") };
  const s = new Settings(env);
  assert.equal(s.found, false);
  assert.equal(s.palette.source, "built-in");
  writeFileSync(join(state, "palette.env"), "red=#010203");
  writeFileSync(env.OVER9K_CONFIG, "wrap=shed");
  s.refresh(500);
  assert.equal(s.config.wrap, "stack");
  s.refresh(1500);
  assert.equal(s.config.wrap, "shed");
  assert.equal(s.palette.get("red"), "#010203");
  assert.equal(s.found, true);
});
