import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { configFile, dataDir, paletteFile, parseConfig } from "../lib/config.ts";
import { loadPalette, parsePalette } from "../lib/palette.ts";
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

const HUES = "red coral orange amber yellow lime green teal cyan sky blue indigo purple magenta pink rose";
const ROLES = "bg_sunk bg surface_1 surface_2 surface_3 border fg fg_dim fg_mute fg_faint on_accent accent ok warn error info muted";
const table = (text: string) => {
  const palette = parsePalette(text, "p.env");
  return Object.fromEntries(`${HUES} ${ROLES}`.split(" ").map((name) => [name, palette.get(name)]));
};

test("a palette file: our names count, the rest is listed", () => {
  const mocha = table("");
  assert.ok(Object.values(mocha).every((hex) => /^#[0-9a-f]{6}$/.test(hex!)));
  assert.equal(mocha.purple, "#cba6f7");
  for (const name of ["mauve", "bar", "toString"]) assert.equal(parsePalette(`${name}=#010203`).get(name), undefined);
  assert.deepEqual(table('mode=dark\nPurple = "#0A0B0C" # note\nred=nope'), { ...mocha, purple: "#0a0b0c" });
  const p = parsePalette("nord8=#010203\nred=#010203\nbar=#010203", "p.env");
  assert.deepEqual([p.source, p.unknown, p.problem], ["p.env", ["nord8", "bar"], ""]);
  assert.deepEqual(table("bar=#010203"), mocha);
});

test("a role the file lacks follows its hue", () => {
  const roles = { accent: "orange", ok: "green", warn: "yellow", error: "red", info: "cyan", muted: "fg_mute", on_accent: "bg_sunk" };
  for (const [role, from] of Object.entries(roles)) {
    assert.deepEqual(table(`${from}=#010203`), { ...table(""), [from]: "#010203", [role]: "#010203" });
    assert.equal(table(`${from}=#010203\n${role}=#040506`)[role], "#040506");
  }
});

test("one Catppuccin name does not drop the file", () => {
  for (const name of ["text", "base", "mauve", "peach", "crust"]) {
    const file = `bg=#000000\nred=#010101\nsky=#020202\n${name}=#030303`;
    assert.deepEqual(table(file), { ...table(""), bg: "#000000", red: "#010101", error: "#010101", sky: "#020202" }, name);
    assert.deepEqual(parsePalette(file, "p.env").unknown, [name]);
  }
  // Catppuccin's accents without its base and text
  const p = parsePalette("red=#010101\nsky=#020202\nmauve=#030303\npeach=#040404", "p.env");
  assert.deepEqual([p.get("sky"), p.get("purple"), p.unknown, p.problem], ["#020202", "#cba6f7", ["mauve", "peach"], ""]);
});

test("a whole Catppuccin palette is huemax's to read", () => {
  const latte = "red=#d20f39\nsky=#04a5e5\nmauve=#8839ef\nbase=#eff1f5\ntext=#4c4f69\naccent=#1e66f5";
  assert.deepEqual(table(latte), table(""));
  const p = parsePalette(latte, "p.env");
  assert.deepEqual([p.source, p.unknown], ["built-in", []]);
  assert.match(p.problem, /^p\.env: .*Catppuccin.*huemax.*https:/);
  // bg and fg say the file is ours
  assert.deepEqual(table(`${latte}\nbg=#000000\nfg=#ffffff`).sky, "#04a5e5");
});

test("a palette file that cannot be read", () => {
  const home = tempDir();
  for (const file of [join(home, "none.env"), home]) {
    const p = loadPalette(file);
    assert.deepEqual([p.source, p.get("red"), p.problem], ["built-in", "#f38ba8", `${file}: cannot be read`]);
  }
  assert.equal(loadPalette("").problem, "");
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
  writeFileSync(env.OVER9K_CONFIG, "palette=~/none.env");
  s.refresh(3000);
  assert.match(s.palette.problem, /none\.env: cannot be read/);
  writeFileSync(env.OVER9K_CONFIG, "palette=~/other.env\n");
  s.refresh(5000);
  assert.match(s.palette.problem, /other\.env/);
});
